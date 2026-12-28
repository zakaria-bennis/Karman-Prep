// Whether a payment's money has gone back to the payer: refunded in full, or disputed at their bank. Asked
// just before a paid page or a late message from Stripe first writes what was bought, since Stripe goes on
// calling the checkout "paid" after either. A partial refund is not one: the purchase stays (rules.ts).
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";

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
  return !!charge && typeof charge !== "string" && (charge.refunded || charge.disputed);
}
