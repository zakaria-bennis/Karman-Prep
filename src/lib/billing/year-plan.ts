// Pro for 12 months is one payment that does not renew (PRO_TERMS in offer.ts), but Stripe sells it as a
// yearly subscription, which would charge again after a year. So once its 12 months are the ones running,
// it is set to end when they do. Never in the free days: their end is the current period's end then, and
// the plan would stop before its payment. Stripe sends customer.subscription.updated when they are over
// (and when another plan is changed to this one), which brings it back here. Server only.
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { yearPlanRunning } from "@/lib/portal/billing-model";

/** Sets a 12-month plan to end with the 12 months paid for, and returns the subscription as it is after.
 *  Safe to repeat: a plan that already ends by then, and any other plan, is left alone. Throws when Stripe
 *  refuses. */
export async function endYearPlan(
  sub: Stripe.Subscription,
  term: string
): Promise<Stripe.Subscription> {
  if (!yearPlanRunning({ status: sub.status, billing_term: term })) return sub;
  const paidTo = sub.items?.data?.[0]?.current_period_end;
  if (!paidTo || sub.cancel_at_period_end || (sub.cancel_at && sub.cancel_at <= paidTo)) return sub;
  return stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
}
