/*
 * The parts of Karman's own billing page that several action files share (billing-actions.ts,
 * plan-change-actions.ts): the student's renewing plan as our table has it, and as Stripe has it
 * now. Server only. The action files ("use server") export only actions, so these live here.
 */
import "server-only";
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { pickSubscription } from "@/lib/billing/subscription-pick";
import { portalDb } from "./own-student";
import { RENEWING_PLAN_IDS } from "./billing-model";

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
}

export const LIVE = new Set(["active", "trialing", "past_due"]);
export const isDev = (id: string) => id.startsWith("sub_dev") || id.startsWith("cus_dev");
export const iso = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

/** The student's renewing plan: the newest live row, else the newest. */
export async function planRow(clerkId: string): Promise<Row | null> {
  const { data, error } = await portalDb()
    .from("subscriptions")
    .select(COLUMNS)
    .eq("user_id", clerkId)
    .in("plan_id", [...RENEWING_PLAN_IDS])
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return pickSubscription((data ?? []) as Row[]);
}

/** What Stripe says about the plan's end, period and status, on top of our saved row. */
export function stateOf(row: Row, sub: Stripe.Subscription): Row {
  return {
    ...row,
    status: sub.status,
    cancel_at_period_end: sub.cancel_at_period_end ?? false,
    cancel_at: iso(sub.cancel_at),
    current_period_end: iso(sub.items?.data?.[0]?.current_period_end) ?? row.current_period_end,
  };
}

/** The subscription as Stripe has it now, with its card and its latest invoice. */
export function liveSub(row: Row) {
  return stripe.subscriptions.retrieve(row.stripe_subscription_id, {
    expand: ["default_payment_method", "latest_invoice"],
  });
}

/** A switch to Practice set for the next payment (plan-change-actions.ts) is a schedule on the
 *  plan; ending the plan, or changing it now, first lets the schedule go, so the plan is the
 *  student's own again. Nothing is charged. */
export async function dropSchedule(sub: Pick<Stripe.Subscription, "schedule">): Promise<void> {
  const id = typeof sub.schedule === "string" ? sub.schedule : sub.schedule?.id;
  if (id) await stripe.subscriptionSchedules.release(id);
}
