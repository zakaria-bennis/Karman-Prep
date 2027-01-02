// ============================================================
// After the cohort deposit is paid (checkout.session.completed with
// metadata term "installments"), schedule the three $300 payments:
// a Stripe subscription schedule on the saved card, starting on the
// start date of the cohort the seat is in (or now, once it has started) and ending by
// itself after the last of them (two weeks apart). Idempotent per checkout session.
// ============================================================

import type Stripe from "stripe";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { alertOnce } from "@/lib/billing/alerts";
import { notRunning } from "@/lib/reserve/programs";
import { getCheckoutPrice, stripe } from "./client";
import { cohortBillingAnchor, cohortStartDate } from "./cohort-installments";
import { cohortInstallmentSpecs } from "./prices";

/** The schedule's id; null for a seat in a class that does not run, which is charged nothing more (the
 *  founder is told: here for a seat paid signed in, by settleReservation in reserve/service.ts for a
 *  reserved one). */
export async function scheduleCohortInstallments(
  session: Stripe.Checkout.Session
): Promise<string | null> {
  if (notRunning(session.metadata?.programId)) {
    if (!session.metadata?.reservationId)
      await alertOnce(`not-running:${session.id}`, "not-running", {
        subject: "ACTION: deposit paid for a class that does not run",
        lines: [
          `The deposit came in for ${session.metadata?.programId}, which does not run.`,
          "No installments were scheduled.",
          "Write to them: offer another class, or refund the payment in Stripe.",
          "",
          `Email: ${session.customer_details?.email ?? "not given"}`,
          `Checkout: ${session.id}`,
        ],
      });
    return null;
  }
  const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;
  if (!customer || !paymentIntentId) {
    throw new Error(`Cohort instalments ${session.id}: no customer or payment on the session`);
  }
  // one schedule per checkout, however often Stripe's message arrives (its own idempotency key is
  // forgotten after a day)
  const existing = await stripe.subscriptionSchedules.list({ customer, limit: 20 });
  const made = existing.data.find((s) => s.metadata?.checkout_session === session.id);
  if (made) return made.id;
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
  const paymentMethod =
    typeof paymentIntent.payment_method === "string"
      ? paymentIntent.payment_method
      : paymentIntent.payment_method?.id;
  if (!paymentMethod) throw new Error(`Cohort instalments ${session.id}: no saved card`);

  const price = await getCheckoutPrice(cohortInstallmentSpecs().installment);
  // on the schedule and on the subscription it makes, so each installment's invoice says which
  // deposit (and so which Cohort plan) it belongs to: billing/stripe-events.ts pauses and resumes it
  const metadata = { ...(session.metadata ?? {}), checkout_session: session.id };
  // the day they paid, not the day this message came
  const paidOn = session.created ? new Date(session.created * 1000) : new Date();
  // the card goes on the customer, never on the schedule: one of its own would go on being charged after the
  // family changed their card on Stripe's page, which changes the customer's (2027-01-01)
  await stripe.customers.update(customer, {
    invoice_settings: { default_payment_method: paymentMethod },
  });
  const schedule = await stripe.subscriptionSchedules.create(
    {
      customer,
      // the family's own cohort: a May or June seat is not charged on the March cohort's dates
      start_date:
        cohortBillingAnchor(new Date(), cohortStartDate(session.metadata?.programId, paidOn)) ??
        "now",
      end_behavior: "cancel",
      phases: [
        {
          metadata,
          items: [{ price: price.id, quantity: 1 }],
          duration: {
            interval: "week",
            interval_count:
              MARCH_PROGRAM.installments.count * MARCH_PROGRAM.installments.everyWeeks,
          },
        },
      ],
      metadata,
    },
    { idempotencyKey: `cohort-installments-${session.id}` }
  );
  return schedule.id;
}
