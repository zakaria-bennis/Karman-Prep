/*
 * The parts of Karman's own billing page that several action files share (billing-actions.ts,
 * plan-change-actions.ts): the student's renewing plan as our table has it, and as Stripe has it
 * now. Server only. The action files ("use server") export only actions, so these live here.
 */
import "server-only";
import type Stripe from "stripe";
import { getCheckoutPrice, stripe } from "@/lib/integrations/stripe/client";
import { findStripePrice, type BillingTerm } from "@/lib/integrations/stripe/prices";
import { pickSubscription } from "@/lib/billing/subscription-pick";
import { portalDb } from "./own-student";
import { RENEWING_PLAN_IDS, type RenewingPlanId } from "./billing-model";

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

/** Stripe's price for a plan and term, checked against offer.ts. */
export async function priceOf(planId: RenewingPlanId, term: BillingTerm): Promise<Stripe.Price> {
  const spec = findStripePrice(planId, term);
  if (!spec) throw new Error(`no ${planId} price for ${term}`);
  return getCheckoutPrice(spec);
}

type PhaseDiscount = Stripe.SubscriptionScheduleUpdateParams.Phase.Discount;
type Ref = string | { id?: string | null } | null | undefined;
const idOf = (x: Ref): string | null => (typeof x === "string" ? x : (x?.id ?? null));

/** The discounts a plan has now, to carry onto every phase of a schedule. A schedule's phases are
 *  written whole, so a phase given none would drop a lasting discount (a promotion code) at the
 *  switch (review of PR 406, 2026-12-17). The discount itself is reused, so it ends when it would
 *  have ended anyway. */
function discountsOf(
  phase: Stripe.SubscriptionSchedule.Phase,
  sub: { discounts?: Ref[] | null }
): PhaseDiscount[] {
  const fromPhase: PhaseDiscount[] = [];
  for (const d of phase.discounts ?? []) {
    const discount = idOf(d.discount as Ref);
    const coupon = idOf(d.coupon as Ref);
    const promotion = idOf(d.promotion_code as Ref);
    if (discount) fromPhase.push({ discount });
    else if (coupon) fromPhase.push({ coupon });
    else if (promotion) fromPhase.push({ promotion_code: promotion });
  }
  if (fromPhase.length) return fromPhase;
  const fromSub: PhaseDiscount[] = [];
  for (const d of sub.discounts ?? []) {
    const discount = idOf(d);
    if (discount) fromSub.push({ discount });
  }
  return fromSub;
}

/** Sets a Pro plan to become Practice at the end of its paid time: Pro until then, then Practice
 *  at its own price, every discount kept. Nothing is charged or refunded now. Returns the day
 *  Practice starts. Stripe refuses a second schedule on the same plan (twice at once). */
export async function scheduleSwitchDown(
  sub: { id: string; discounts?: Ref[] | null },
  term: BillingTerm,
  userId: string
): Promise<string> {
  const [pro, practice] = await Promise.all([priceOf("pro", term), priceOf("practice", term)]);
  const schedule = await stripe.subscriptionSchedules.create({ from_subscription: sub.id });
  const first = schedule.phases[0];
  if (!first) throw new Error("the schedule has no current phase");
  const discounts = discountsOf(first, sub);
  const updated = await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    phases: [
      {
        items: [{ price: pro.id, quantity: 1 }],
        start_date: first.start_date,
        end_date: first.end_date,
        proration_behavior: "none",
        discounts,
      },
      {
        items: [{ price: practice.id, quantity: 1 }],
        duration: { interval: "month", interval_count: term === "quarter" ? 3 : 1 },
        proration_behavior: "none",
        discounts,
        metadata: { userId, planId: "practice", term },
      },
    ],
  });
  return iso(updated.phases[1]?.start_date ?? first.end_date) ?? "";
}
