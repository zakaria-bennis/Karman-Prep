import "server-only";
// Buying extra tutoring hours from the Schedule tab (founder, 2026-11-17).
//   One payment is opened when the tab is, for one hour. Changing how many hours changes that same
//   payment, so nothing has to reload. What it costs is worked out here, never taken from the
//   browser (see hoursPriceCents: bulk is cheaper).
//   A family that has paid Karman before has a card on file: that card is offered first, as one
//   button. Every payment for hours keeps its card for next time.
//   A paid purchase is kept once in private_hour_purchases, whether the page or Stripe's webhook
//   reports it first.
import { holdsCohort } from "@/lib/checkout/package-rules";
import { alertGivenBack, moneyWentBack } from "@/lib/billing/given-back";
import { alertOnce, alertUntilSent, buyerOf, emailBuyerUntilSent } from "@/lib/billing/alerts";
import { money, saleText } from "@/lib/billing/alert-text";
import { tellHoursBought } from "@/lib/billing/bought";
import { CHECKOUT_NOTICES } from "@/lib/checkout/notices";
import type Stripe from "stripe";
import { getOrCreateCustomer, stripe } from "@/lib/integrations/stripe/client";
import { createAdminClient } from "@/lib/supabase/server";
import { HOURS_KIND, HOURS_MAX, hoursPriceCents } from "./hours-shared";

/** Selling hours for real money waits for the founder: bookings are not real yet, so on a live
 *  Stripe key this stays shut until PRIVATE_HOURS_SALES is "on". A test key is always allowed. */
export function hoursSalesOpen(env: Record<string, string | undefined>): boolean {
  const key = env.STRIPE_SECRET_KEY ?? "";
  if (!key) return false;
  return !key.startsWith("sk_live") || env.PRIVATE_HOURS_SALES === "on";
}

const whole = (hours: number) => Math.min(HOURS_MAX, Math.max(1, Math.round(hours)));

export interface SavedCard {
  id: string;
  brand: string;
  last4: string;
}
/** The card the family last paid with, if Stripe holds one for them. */
export async function savedCard(customerId: string): Promise<SavedCard | null> {
  const cards = await stripe.paymentMethods.list({ customer: customerId, type: "card", limit: 1 });
  const card = cards.data[0];
  return card?.card ? { id: card.id, brand: card.card.brand, last4: card.card.last4 } : null;
}

export async function openHoursPayment(args: { clerkId: string; email: string; hours: number }) {
  const customer = await getOrCreateCustomer(args.clerkId, args.email);
  const hours = whole(args.hours);
  const [intent, card] = await Promise.all([
    stripe.paymentIntents.create({
      amount: hoursPriceCents(hours),
      currency: "usd",
      customer: customer.id,
      automatic_payment_methods: { enabled: true },
      // a card is kept, so the next purchase is one button. It is asked of cards only: asked of
      // the whole payment, Stripe would take away the ways to pay that cannot be kept (pay later)
      payment_method_options: { card: { setup_future_usage: "on_session" } },
      description: "Private tutoring hours",
      // Stripe's receipt goes to the buyer in live mode, whatever the Dashboard's receipt setting
      receipt_email: args.email,
      metadata: { kind: HOURS_KIND, userId: args.clerkId, hours: String(hours) },
    }),
    savedCard(customer.id),
  ]);
  return { intent, card };
}

const mine = (intent: Stripe.PaymentIntent, clerkId: string) =>
  intent.metadata?.kind === HOURS_KIND && intent.metadata.userId === clerkId;

/** Changes how many hours an open payment is for. Null when it is not this person's, or is
 *  already under way. */
export async function setHours(
  intentId: string,
  clerkId: string,
  hours: number
): Promise<number | null> {
  const intent = await stripe.paymentIntents.retrieve(intentId);
  if (!mine(intent, clerkId)) return null;
  if (!["requires_payment_method", "requires_confirmation"].includes(intent.status)) return null;
  const next = whole(hours);
  const amount = hoursPriceCents(next);
  await stripe.paymentIntents.update(intentId, {
    amount,
    metadata: { ...intent.metadata, hours: String(next) },
  });
  return amount;
}

/** What a payment bought, once it has succeeded. The hours are believed only when the amount paid
 *  is what that many hours cost. */
function bought(intent: Stripe.PaymentIntent): { hours: number; amountCents: number } | null {
  if (intent.metadata?.kind !== HOURS_KIND || intent.status !== "succeeded") return null;
  const hours = Number(intent.metadata.hours);
  if (!Number.isInteger(hours) || hours < 1 || hours > HOURS_MAX) return null;
  if (intent.amount_received !== hoursPriceCents(hours)) return null;
  return { hours, amountCents: intent.amount_received };
}

/** What recordHoursPayment says when a Cohort seat paid for hours (none are added). */
export const REFUSED_COHORT = "refused: a Cohort seat";
/** And when the money went back to the payer before the hours were kept. */
export const REFUNDED = "refused: refunded";

/** Keeps one row for a paid purchase of hours. Safe to run twice. */
export async function recordHoursPayment(intent: Stripe.PaymentIntent): Promise<string> {
  const paid = bought(intent);
  if (!paid) return "not a paid purchase of hours";
  const clerkId = intent.metadata.userId;
  const supa = createAdminClient();
  const { data: user, error: readError } = await supa
    .from("users")
    .select("id, email")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (readError) throw new Error(`the account could not be read: ${readError.message}`);
  if (!user) {
    // paid by an account we do not have: the money is in, the founder must place it or refund it
    await alertUntilSent(`hours-no-user:${intent.id}`, "hours-no-user", {
      subject: "Private hours paid by an account we cannot find",
      lines: [
        "A payment for Private hours came in, but its account is not in our records, so no hours were added.",
        `Find the buyer, then add the hours or refund payment ${intent.id} in Stripe.`,
        `Check private_hour_purchases for ${intent.id} first: the buyer's page may record the hours itself once the account exists.`,
      ],
    });
    return "no such user";
  }
  // already kept (the page, or an earlier webhook): its hours stand, even if the student has joined
  // the Cohort since, so a late report never turns added hours into a refusal
  const { data: kept, error: keptError } = await supa
    .from("private_hour_purchases")
    .select("hours")
    .eq("stripe_payment_intent_id", intent.id)
    .maybeSingle();
  if (keptError) throw new Error(`the purchase could not be read: ${keptError.message}`);
  if (kept) return `${(kept as { hours: number }).hours} hours`;
  // asked first, so a payment already refunded is never said to be waiting for its refund
  if (await moneyWentBack(intent)) {
    await alertGivenBack(intent.id, `${paid.hours} Private ${paid.hours === 1 ? "hour" : "hours"}`);
    return REFUNDED;
  }
  // never hours on a Cohort seat (founder, 2026-12-02): refused before payment, so only a race can
  // get here; the founder is told, to refund it (throws until told, so the webhook retries)
  if (await holdsCohort(clerkId)) {
    await alertUntilSent(`cohort-hours:${intent.id}`, "cohort-package", {
      subject: "Private hours paid for a Cohort student: refund",
      lines: [
        "Cohort students cannot buy Private hours, so none were added.",
        `Refund payment ${intent.id} in Stripe.`,
      ],
    });
    // the buyer may have left the page on "hours in a few minutes": they hear of the refund too.
    // Best effort once the founder knows: a failed email stays recorded unsent and never blocks the
    // refusal (the page then shows it, and the webhook is not retried for days over an email)
    const to = intent.receipt_email ?? (user as { email?: string | null }).email ?? null;
    if (to)
      await emailBuyerUntilSent(`cohort-hours-buyer:${intent.id}`, to, {
        subject: "Your Private hours payment will be refunded",
        lines: [CHECKOUT_NOTICES["cohort-refund"]],
      }).catch((e) => console.error("[schedule/hours] buyer refund email", e));
    return REFUSED_COHORT;
  }
  // hours paid after the sale ended (midnight Central as the SAT day began) are kept like any others
  // and never refunded, and count at once: hours never end with an SAT (founder, 2026-12-17)
  const { error } = await supa.from("private_hour_purchases").upsert(
    {
      user_id: user.id,
      hours: paid.hours,
      amount_cents: paid.amountCents,
      stripe_payment_intent_id: intent.id,
    },
    { onConflict: "stripe_payment_intent_id", ignoreDuplicates: true }
  );
  if (error) throw error;
  // the founder hears of hours sold as of a package sold (billing test, 2026-12-17): once per
  // payment, whether the page or the webhook keeps it first (alertOnce logs a failed send)
  await alertOnce(
    `sale:${intent.id}`,
    "sale",
    saleText({
      what: `Private hours, ${paid.hours} ${paid.hours === 1 ? "hour" : "hours"}`,
      amount: money(paid.amountCents),
      buyer: await buyerOf(clerkId),
      bank: false,
      tutor: false,
    })
  );
  await tellHoursBought({
    ref: intent.id,
    clerkId,
    payerEmail: intent.receipt_email ?? null,
    hours: paid.hours,
    cents: paid.amountCents,
  });
  return `${paid.hours} hours`;
}

/** The page asks whether its payment went through. If it did, the purchase is kept here too, in
 *  case the webhook is slow. Null unless it is this person's and paid. */
export async function hoursPaid(
  intentId: string,
  clerkId: string
): Promise<
  { hours: number } | { refused: "cohort-refund" | "payment-returned" } | { pending: true } | null
> {
  const intent = await stripe.paymentIntents.retrieve(intentId);
  if (!mine(intent, clerkId)) return null;
  const paid = bought(intent);
  if (!paid) return null;
  const kept = await recordHoursPayment(intent).catch((error: unknown) => {
    // the webhook keeps the purchase (or refuses it) once this clears
    console.error("[schedule/hours] the purchase was paid but not kept yet:", error);
    return null;
  });
  // a Cohort seat gets no hours (founder, 2026-12-02): the page must not say they were added
  if (kept === REFUSED_COHORT) return { refused: "cohort-refund" };
  if (kept === REFUNDED) return { refused: "payment-returned" };
  // not settled here (a read or the alert failed): the page must not say hours were added either
  if (kept !== `${paid.hours} hours`) return { pending: true };
  return { hours: paid.hours };
}
