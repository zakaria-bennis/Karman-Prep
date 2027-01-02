// What the next payment of a plan will really be, for the emails that name it. A promotion code on the plan
// makes it less than the plan's price, and only Stripe knows that. Server only.
import { stripe } from "@/lib/integrations/stripe/client";
import { formatPrice } from "@/lib/marketing/offer";

/** Stripe's own sum for it, in cents: less than the plan's price with a code, or when a Cohort seat ends the plan inside
 *  the time it would pay for. `until`: as if the plan ended then. Null without an answer. */
export async function nextCents(subscriptionId: string, until?: string): Promise<number | null> {
  try {
    const ends = until && { subscription_details: { cancel_at: Date.parse(until) / 1000 } };
    return (await stripe.invoices.createPreview({ subscription: subscriptionId, ...(ends || {}) }))
      .amount_due;
  } catch (e) {
    console.error("[billing] the next payment's amount was not read", e);
    return null;
  }
}

/** "$199", or "$179.10" with a code on the plan. Without an answer from Stripe, the plan's own price. */
export async function nextPayment(subscriptionId: string, price: number): Promise<string> {
  const cents = await nextCents(subscriptionId);
  if (cents === null) return formatPrice(price);
  return cents % 100 ? `$${(cents / 100).toFixed(2)}` : formatPrice(cents / 100);
}
