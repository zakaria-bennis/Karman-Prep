// A payer asked their bank to take a payment back (a dispute). Stripe takes the money out until the bank
// decides, and gives a day to answer by. What the payment bought is paused meanwhile (founder, 2026-12-28:
// "Pause the plan"): it comes back by itself when the bank sides with Karman, and is taken back for good,
// as a full refund takes it (rules.ts), when it does not. A bank that only asks (an inquiry) has taken no
// money, so nothing is paused. Each step can run twice: Stripe sends some events more than once and in any
// order, so the dispute is read as it is now. The founder is told each time. Server only.
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { HOLD_KEY, statusOf, subscriptionRow } from "@/lib/integrations/stripe/subscription-row";
import { disputeTold } from "@/lib/mail/plan-told";
import { createAdminClient } from "@/lib/supabase/server";
import { disputeText, type DisputeEffect } from "./alert-text";
import { alertUntilSent, buyerOf } from "./alerts";
import { buyerWhat } from "./buyer-email";
import { addHold, dropHold, heldBy, markOf } from "./holds";
import {
  boughtWith,
  orderOf,
  payerFor,
  endSubscription,
  removeCheckoutGrant,
  sessionsBooked,
  stopInstallments,
  type Bought,
} from "./stripe-events";

const idOf = (x: string | { id: string } | null | undefined) =>
  typeof x === "string" ? x : (x?.id ?? null);

type Stage = "asked" | "held" | "lost" | "over";
export function stageOf(status: Stripe.Dispute.Status): Stage {
  if (status === "lost") return "lost";
  if (status === "needs_response" || status === "under_review") return "held";
  if (status === "warning_needs_response" || status === "warning_under_review") return "asked";
  return "over"; // won, an inquiry that closed, or one settled before it began
}

interface Held {
  dispute: Stripe.Dispute;
  stage: "held" | "lost" | "over";
  charge: Stripe.Charge;
}

/** Extra hours: none of them count while the money is gone, by the same number a refund sets. */
async function hours({ stage, charge }: Held, payment: string): Promise<boolean> {
  const db = createAdminClient();
  const { data: row, error } = await db
    .from("private_hour_purchases")
    .select("amount_cents")
    .eq("stripe_payment_intent_id", payment)
    .maybeSingle();
  if (error) throw error;
  if (!row) return false;
  const { error: writeError } = await db
    .from("private_hour_purchases")
    .update({ refunded_cents: stage === "over" ? charge.amount_refunded : row.amount_cents })
    .eq("stripe_payment_intent_id", payment);
  if (writeError) throw writeError;
  return true;
}

/** A package or a Cohort seat, by the checkout that gave it. */
async function grant({ dispute, stage, charge }: Held, ref: string): Promise<boolean> {
  const db = createAdminClient();
  const mark = markOf(dispute.created);
  const set = (revoked_at: string | null) =>
    db.from("plan_grants").update({ revoked_at }).eq("source", "purchase").eq("source_ref", ref);
  if (stage !== "over") {
    // the hold first: an installment paid in between must not turn the plan on again
    await addHold(dispute.id, ref, mark);
    const { error } = await set(mark).is("revoked_at", null);
    if (error) throw error;
  } else {
    const other = await heldBy(ref, dispute.id);
    // refunded in full meanwhile: it stays off
    if (other || !charge.refunded) {
      const { error } = await set(other).eq("revoked_at", mark);
      if (error) throw error;
    }
    await dropHold(dispute.id);
  }
  const { data, error } = await db
    .from("plan_grants")
    .select("id")
    .eq("source", "purchase")
    .eq("source_ref", ref)
    .limit(1);
  if (error) throw error;
  return !!data?.length;
}

/** A renewing plan (Pro, an outside tutor's): the hold is kept on Stripe's own record, which our row is
 *  always written from, and no renewal is charged meanwhile. */
async function renewing({ dispute, stage }: Held, id: string): Promise<boolean> {
  const now = await stripe.subscriptions.retrieve(id);
  // a school's yearly bill, or one made by hand in Stripe
  if (!subscriptionRow(now)) return false;
  if (now.status === "canceled" || now.status === "incomplete_expired") {
    await dropHold(dispute.id);
    return false;
  }
  if (stage === "lost") {
    await endSubscription(id);
    await dropHold(dispute.id);
    return true;
  }
  if (stage === "held") await addHold(dispute.id, id, markOf(dispute.created));
  const off = stage === "held" || (await heldBy(id, dispute.id)) !== null;
  const sub = await stripe.subscriptions.update(id, {
    metadata: { [HOLD_KEY]: off ? "1" : "" },
    pause_collection: off ? { behavior: "void" } : "",
  });
  const { error } = await createAdminClient()
    .from("subscriptions")
    .update({ status: statusOf(sub) })
    .eq("stripe_subscription_id", id)
    .neq("status", "canceled");
  if (error) throw error;
  if (stage === "over") await dropHold(dispute.id);
  return true;
}

/** Pauses, gives back or takes back what the payment bought. False when nothing on an account came from it. */
async function settle(held: Held, payment: string, bought: Bought): Promise<boolean> {
  switch (bought.paidFor) {
    case "hours":
      return hours(held, payment);
    case "subscription":
      return !!bought.subscriptionId && renewing(held, bought.subscriptionId);
    default: {
      if (!bought.checkoutSession) return false;
      const gave = await grant(held, bought.checkoutSession);
      // one lost installment keeps the seat paused and stops no payment: the founder decides, and is told
      if (held.stage !== "lost" || bought.paidFor === "cohort-installment") return gave;
      await removeCheckoutGrant(bought.checkoutSession);
      if (bought.paidFor === "cohort-deposit")
        await stopInstallments(idOf(held.charge.customer), bought.checkoutSession);
      return gave;
    }
  }
}

/** Throws when Stripe cannot be asked, a change is not kept or the alert is not sent, so the webhook is
 *  tried again. */
export async function onDispute(sent: Stripe.Dispute): Promise<void> {
  const chargeId = idOf(sent.charge);
  const [dispute, charge] = await Promise.all([
    stripe.disputes.retrieve(sent.id),
    chargeId ? stripe.charges.retrieve(chargeId) : null,
  ]);
  const stage = stageOf(dispute.status);
  const payment = idOf(charge?.payment_intent);
  const bought = payment ? await boughtWith(await stripe.paymentIntents.retrieve(payment)) : null;
  let effect: DisputeEffect = stage;
  if (stage !== "asked") {
    const changed =
      !!charge &&
      !!payment &&
      !!bought &&
      (await settle({ dispute, stage, charge }, payment, bought));
    if (!changed) effect = "nothing";
    else if (dispute.status === "warning_closed") effect = "closed";
    else if (stage === "lost" && bought?.paidFor === "cohort-installment")
      effect = "installment-lost";
  }
  const order = await orderOf(bought?.orderId);
  // lost: the money is gone for good, so hours nobody has taken yet wait for nobody
  if (order && stage === "lost" && bought?.checkoutSession) {
    const { orderRefunded } = await import("@/lib/private-orders/about");
    await orderRefunded(bought.orderId!, bought.checkoutSession);
  }
  const buyer = order
    ? order.buyer
    : bought && charge
      ? await payerFor(bought, charge)
      : await buyerOf(null, charge?.billing_details?.phone ?? null);
  const hoursOrPackage = bought?.paidFor === "package" || bought?.paidFor === "hours";
  await alertUntilSent(
    `dispute:${dispute.id}:${stage}`,
    "dispute",
    disputeText({
      what: bought?.what ?? null,
      cents: dispute.amount,
      stage,
      won: dispute.status === "won" || dispute.status === "warning_closed",
      effect,
      installments:
        bought?.paidFor === "cohort-deposit" || bought?.paidFor === "cohort-installment",
      // the hours are off but the sessions are not: whether they happen is the founder's to decide
      booked:
        hoursOrPackage && (effect === "held" || effect === "lost")
          ? order
            ? await order.booked()
            : bought?.userId
              ? await sessionsBooked(bought.userId)
              : []
          : [],
      students: order?.students,
      reason: dispute.reason,
      dueBy: dispute.evidence_details?.due_by ?? null,
      charge: chargeId ?? dispute.id,
      buyer: {
        ...buyer,
        name: buyer.name ?? charge?.billing_details?.name ?? null,
        email: buyer.email ?? charge?.billing_details?.email ?? null,
      },
    })
  );
  // whose plan it is hears it too: it stopped, or came back. One taken back for good is a plan that ended
  if (bought && (effect === "held" || (effect === "over" && !charge?.refunded)))
    // every student who has the hours; the payer is written to once, with the first
    for (const clerkId of order?.accounts.length ? order.accounts : [bought.userId])
      await disputeTold({
        dispute: dispute.id,
        back: effect === "over",
        what: bought.paidFor === "hours" ? "Private hours" : buyerWhat(bought.planId),
        cents: dispute.amount,
        clerkId,
        payer: { ...buyer, email: buyer.email ?? charge?.billing_details?.email ?? null },
      });
}
