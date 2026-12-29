// One Stripe subscription as its row in `subscriptions`. Used by the webhook, and by the plan payment
// page, which records a plan the moment it is paid without waiting for Stripe's message.
import type Stripe from "stripe";
import { subscriptionMetadataSchema } from "./schemas";

/** Set on a Stripe subscription while a payment for it is disputed (billing/disputes.ts). */
export const HOLD_KEY = "dispute_hold";

/** The plan's status as Karman reads it: Stripe's, or "paused" while a dispute holds a running plan. */
export const statusOf = (sub: Pick<Stripe.Subscription, "status" | "metadata">): string =>
  sub.metadata?.[HOLD_KEY] && ["active", "trialing", "past_due"].includes(sub.status)
    ? "paused"
    : sub.status;

/** When Stripe ended it: its message can come later. */
export const endedAt = (sub: Pick<Stripe.Subscription, "ended_at">): string =>
  new Date(sub.ended_at ? sub.ended_at * 1000 : Date.now()).toISOString();

/**
 * The `subscriptions` row for a Stripe subscription, or null when it was not
 * made by our Checkout (no userId) or bills a price we do not sell. The plan
 * and term come from the price first, because a plan switch in the Stripe
 * portal changes the price but not the subscription's own metadata.
 */
export function subscriptionRow(sub: Stripe.Subscription) {
  const item = sub.items?.data?.[0];
  const priceMeta = item?.price?.metadata ?? {};
  const meta = subscriptionMetadataSchema.safeParse({
    userId: sub.metadata?.userId,
    planId: priceMeta.plan_id ?? sub.metadata?.planId,
    term: priceMeta.term ?? sub.metadata?.term,
  });
  if (!meta.success) {
    console.warn(`[stripe] skipped subscription ${sub.id}: bad metadata`, meta.error.issues);
    return null;
  }
  return {
    userId: meta.data.userId,
    row: {
      user_id: meta.data.userId,
      stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
      stripe_subscription_id: sub.id,
      plan_id: meta.data.planId,
      billing_term: meta.data.term,
      status: statusOf(sub),
      current_period_end: item?.current_period_end
        ? new Date(item.current_period_end * 1000).toISOString()
        : null,
      // Set to end at the close of the paid time: the plan still reads active until then, and the
      // portal says the day it ends (founder, 2026-12-05). Stripe may set either field.
      cancel_at_period_end: sub.cancel_at_period_end ?? false,
      cancel_at: sub.cancel_at ? new Date(sub.cancel_at * 1000).toISOString() : null,
      // The first payment is due when the free days end: the money pages count from there.
      trial_end: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
      // The day it ended, so the Revenue dashboard can compute real monthly churn.
      canceled_at: sub.status === "canceled" ? endedAt(sub) : null,
    },
  };
}

/** A subscription that never has a `subscriptions` row: a Cohort installment schedule (it carries
 *  its deposit's checkout session, installment-schedule.ts) or a guest's renewing plan not claimed
 *  yet (guest.ts). Its end needs nothing recorded. */
export function hasNoRowByDesign(sub: Stripe.Subscription): boolean {
  const meta = sub.metadata ?? {};
  return !!meta.checkout_session || meta.term === "installments" || meta.guest === "1";
}
