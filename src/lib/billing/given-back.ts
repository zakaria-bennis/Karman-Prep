// Whether a payment's money has gone back to the payer: refunded in full, or disputed at their bank. Asked
// just before what was bought is written. A partial refund is not one: the purchase stays (rules.ts).
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { alertUntilSent } from "./alerts";

/** Throws when Stripe could not be asked, so the caller tries again and nothing is written meanwhile. */
export async function moneyWentBack(
  payment: string | Stripe.PaymentIntent | null | undefined
): Promise<boolean> {
  if (!payment) return false; // nothing was charged (a fully discounted checkout)
  // read again even when the caller holds it: what they hold may be from before the refund
  const id = typeof payment === "string" ? payment : payment.id;
  const { latest_charge: charge } = await stripe.paymentIntents.retrieve(id, {
    expand: ["latest_charge"],
  });
  if (!charge || typeof charge === "string") return false;
  if (charge.refunded || !charge.disputed) return charge.refunded;
  // Stripe goes on calling a charge disputed after Karman won: only an open or lost one took the money
  const { data } = await stripe.disputes.list({ payment_intent: id, limit: 20 });
  return data.some((d) => ["needs_response", "under_review", "lost"].includes(d.status));
}

/** The founder hears, once per payment, that what it bought was not added, and what to do if the money
 *  comes back. Never throws: the record is written first and shows on Today even when its email fails. */
export async function alertGivenBack(payment: string, what: string): Promise<void> {
  await alertUntilSent(`given-back:${payment}`, "given-back", {
    subject: `Not added: ${what}, refunded or disputed`,
    lines: [
      `The payment for ${what} was refunded in full or is disputed at the bank, so nothing was added to the account.`,
      `Find ${payment} in Stripe. If a dispute is settled in your favor, add the purchase by hand in Admin.`,
    ],
  }).catch((e) => console.error("[billing] given-back alert", e));
}

/** The same, for a reserved Cohort seat by its checkout, as its link is opened. The founder hears of one
 *  whose payment went back, unless `added` says the account was given the seat's plan. */
export async function seatWentBack(
  checkoutId: string | null,
  added: () => Promise<boolean> = async () => false
): Promise<boolean> {
  if (!checkoutId) return false; // a seat paid another way
  const { payment_intent } = await stripe.checkout.sessions.retrieve(checkoutId);
  const back = await moneyWentBack(payment_intent);
  if (back && !(await added())) await alertGivenBack(checkoutId, "a reserved Cohort seat");
  return back;
}
