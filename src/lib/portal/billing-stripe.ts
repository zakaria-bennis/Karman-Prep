/*
 * The parts of Karman's own billing page that its actions share (billing-actions.ts): the
 * student's Pro plan as our table has it, and as Stripe has it now. Server only. The action files
 * ("use server") export only actions, so these live here.
 */
import "server-only";
import type Stripe from "stripe";
import { ENDS_WITH_COHORT } from "@/lib/checkout/renewing";
import { stripe } from "@/lib/integrations/stripe/client";
import { statusOf } from "@/lib/integrations/stripe/subscription-row";
import { pickSubscription } from "@/lib/billing/subscription-pick";
import { portalDb } from "./own-student";
import { RENEWING_PLAN_ID, STRIPE_FEEDBACK, type CancelReason } from "./billing-model";

const COLUMNS =
  "user_id, stripe_customer_id, stripe_subscription_id, plan_id, billing_term, status, current_period_end, cancel_at_period_end, cancel_at, created_at";

export interface Row {
  user_id: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  plan_id: string;
  billing_term: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  cancel_at: string | null;
  /** The day a Cohort seat opens and this plan ends, when that is what ends it (stateOf). */
  cohort_ends_at?: string | null;
}

/** "paused": a payment is disputed at the bank (billing/disputes.ts). The plan can still be canceled. */
export const LIVE = new Set(["active", "trialing", "past_due", "paused"]);
export const isDev = (id: string) => id.startsWith("sub_dev") || id.startsWith("cus_dev");
export const iso = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

/** The student's Pro plan: the newest live row, else the newest. */
export async function planRow(clerkId: string): Promise<Row | null> {
  const { data, error } = await portalDb()
    .from("subscriptions")
    .select(COLUMNS)
    .eq("user_id", clerkId)
    .eq("plan_id", RENEWING_PLAN_ID)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return pickSubscription((data ?? []) as Row[]);
}

/** Set to end when a Cohort seat opens (checkout/pro-until-cohort.ts), not by its payer. */
export const endsWithCohort = (sub: Stripe.Subscription) => !!sub.metadata?.[ENDS_WITH_COHORT];

/** What Stripe says about the plan's end, period and status, on top of our saved row. A plan that ends
 *  with a Cohort seat still renews until then, so while a renewal is left it reads as one that renews,
 *  and can be canceled before it; `cohort_ends_at` keeps the day either way. */
export function stateOf(row: Row, sub: Stripe.Subscription): Row {
  const periodEnd = sub.items?.data?.[0]?.current_period_end;
  const renewsFirst =
    endsWithCohort(sub) && !!sub.cancel_at && !!periodEnd && periodEnd < sub.cancel_at;
  return {
    ...row,
    status: statusOf(sub),
    cancel_at_period_end: sub.cancel_at_period_end ?? false,
    cancel_at: renewsFirst ? null : iso(sub.cancel_at),
    cohort_ends_at: endsWithCohort(sub) && !sub.ended_at ? iso(sub.cancel_at) : null,
    // a plan that ended before its period did ends on that day
    current_period_end:
      iso(sub.ended_at) ?? iso(sub.items?.data?.[0]?.current_period_end) ?? row.current_period_end,
  };
}

/** The subscription as Stripe has it now, with its card and its latest invoice. */
export function liveSub(row: Row) {
  return stripe.subscriptions.retrieve(row.stripe_subscription_id, {
    expand: ["default_payment_method", "latest_invoice"],
  });
}

/** What Stripe keeps about a cancel. */
export const whyCanceled = (reason: CancelReason, note?: string) => ({
  feedback: STRIPE_FEEDBACK[reason],
  ...(note ? { comment: note } : {}),
});

/** Ends a 12-month plan whose one payment failed (yearPlanUnpaid), and the payment with it. The plan
 *  first: Stripe then stops trying the card, and voiding the invoice of a plan still on would make it
 *  read as paid. Returns when it ended; throws only when Stripe did not end the plan. */
export async function endUnpaidYear(row: Row, reason: CancelReason, note?: string) {
  let ended = new Date().toISOString();
  if (!isDev(row.stripe_subscription_id)) {
    const sub = await stripe.subscriptions.cancel(row.stripe_subscription_id, {
      cancellation_details: whyCanceled(reason, note),
    });
    ended = iso(sub.ended_at) ?? ended;
    // so it can't be paid from Stripe's own invoice page either
    try {
      const open = await stripe.invoices.list({
        subscription: row.stripe_subscription_id,
        status: "open",
      });
      for (const inv of open.data) if (inv.id) await stripe.invoices.voidInvoice(inv.id);
    } catch (e) {
      console.error("[billing] unpaid invoice not voided:", e instanceof Error ? e.message : e);
    }
  }
  const { error } = await portalDb()
    .from("subscriptions")
    .update({ status: "canceled", canceled_at: ended, current_period_end: ended })
    .eq("stripe_subscription_id", row.stripe_subscription_id)
    .eq("user_id", row.user_id);
  // Stripe has ended it, and its webhook saves that too
  if (error) console.error("[billing] plan end not saved after Stripe's change:", error.message);
  return ended;
}
