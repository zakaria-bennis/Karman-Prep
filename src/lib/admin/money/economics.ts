// ============================================================
// What each plan brings in, for the admin Revenue dashboard.
// Prices come from src/lib/marketing/offer.ts (plan ladder,
// founder 2026-11-08):
//   · Subscription plans: a `subscriptions` row with plan_id
//     (pro, tutor-affiliate) and billing_term (month, quarter,
//     year). Counted at their monthly value: the monthly price,
//     the 3-month price over 3, or the 12-month price over 12.
//     Practice is not sold (founder, 2026-12-20), so an old
//     `practice` row counts as an unknown plan.
//   · One-time plans: a `plan_grants` row with source 'purchase'
//     (cohort, private-10, private-20). Counted when bought.
// ============================================================

import {
  MARCH_PROGRAM,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  TUTOR_AFFILIATE_PLAN,
  formatPrice,
} from "@/lib/marketing/offer";
import {
  ONE_TIME_PLAN_IDS,
  SUBSCRIPTION_PLAN_IDS,
  type OneTimePlanId,
  type SubscriptionPlanId,
} from "@/lib/plans/catalog";
import type { TierBreakdown } from "./types";

interface RenewingPlan {
  label: string;
  monthly: number;
  /** One payment for 3 months, or null when the plan is monthly only. */
  threeMonths: number | null;
  /** One payment for 12 months that does not renew, or null when the plan has no such term. */
  year: number | null;
  color: string;
}

interface OneTimePlan {
  label: string;
  price: number;
  /** Tutoring hours in the package, or null for the cohort. */
  hours: number | null;
  color: string;
}

function privatePackage(id: "private-10" | "private-20") {
  const pkg = PRIVATE_PACKAGES.find((p) => p.id === id);
  if (!pkg) throw new Error(`offer.ts has no private package ${id}`);
  return pkg;
}

export const RENEWING_PLANS: Record<SubscriptionPlanId, RenewingPlan> = {
  pro: {
    label: PRO_PLAN.name,
    monthly: PRO_PLAN.monthly,
    threeMonths: PRO_PLAN.threeMonths,
    year: PRO_PLAN.year,
    color: "#8BA86A",
  },
  "tutor-affiliate": {
    label: TUTOR_AFFILIATE_PLAN.name,
    monthly: TUTOR_AFFILIATE_PLAN.monthly,
    threeMonths: null,
    year: null,
    color: "#E0A24A",
  },
};

export const ONE_TIME_PLANS: Record<OneTimePlanId, OneTimePlan> = {
  cohort: {
    label: MARCH_PROGRAM.planName,
    price: MARCH_PROGRAM.price,
    hours: null,
    color: "#C8AB6A",
  },
  "private-10": {
    label: privatePackage("private-10").name,
    price: privatePackage("private-10").price,
    hours: privatePackage("private-10").hours,
    color: "#B07A5A",
  },
  "private-20": {
    label: privatePackage("private-20").name,
    price: privatePackage("private-20").price,
    hours: privatePackage("private-20").hours,
    color: "#7A6AA8",
  },
};

export function isRenewingPlan(id: string): id is SubscriptionPlanId {
  return (SUBSCRIPTION_PLAN_IDS as readonly string[]).includes(id);
}

export function isOneTimePlan(id: string): id is OneTimePlanId {
  return (ONE_TIME_PLAN_IDS as readonly string[]).includes(id);
}

/** The term a subscription row really bills on. A term the plan does not offer counts as monthly. */
export function termOf(planId: SubscriptionPlanId, term: string): "month" | "quarter" | "year" {
  const plan = RENEWING_PLANS[planId];
  if (term === "quarter" && plan.threeMonths !== null) return "quarter";
  if (term === "year" && plan.year !== null) return "year";
  return "month";
}

/** What one subscription bills, per payment. */
export function paymentFor(planId: SubscriptionPlanId, term: string): number {
  const plan = RENEWING_PLANS[planId];
  const billed = termOf(planId, term);
  if (billed === "quarter") return plan.threeMonths ?? plan.monthly;
  if (billed === "year") return plan.year ?? plan.monthly;
  return plan.monthly;
}

/** One subscription's monthly value: the monthly price, the 3-month price over 3, or the 12-month
 *  price over 12. */
export function monthlyValue(planId: SubscriptionPlanId, term: string): number {
  const billed = termOf(planId, term);
  const payment = paymentFor(planId, term);
  return billed === "quarter" ? payment / 3 : billed === "year" ? payment / 12 : payment;
}

export interface SubscriptionLine {
  plan_id: string;
  billing_term: string;
}

export interface PurchaseLine {
  plan_id: string;
  /** What was paid, when not the plan's own price. */
  paid_cents?: number | null;
}

/** Monthly value of every active renewing subscription, in whole dollars. */
export function renewingMrr(activeSubs: SubscriptionLine[]): number {
  const total = activeSubs.reduce(
    (sum, s) => sum + (isRenewingPlan(s.plan_id) ? monthlyValue(s.plan_id, s.billing_term) : 0),
    0
  );
  return Math.round(total);
}

/**
 * One row per plan for the table and the pie. Renewing plans show their
 * active subscribers at monthly value; one-time plans show the students who
 * hold one now and the purchases made in the last 30 days.
 */
export function planBreakdown(
  activeSubs: SubscriptionLine[],
  activeGrants: PurchaseLine[],
  purchases30d: PurchaseLine[]
): TierBreakdown[] {
  const renewing = SUBSCRIPTION_PLAN_IDS.map((planId): TierBreakdown => {
    const plan = RENEWING_PLANS[planId];
    const subs = activeSubs.filter((s) => s.plan_id === planId);
    const count = (term: string) => subs.filter((s) => termOf(planId, s.billing_term) === term);
    const quarterly = count("quarter").length;
    const yearly = count("year").length;
    const parts = [`${count("month").length} monthly × ${formatPrice(plan.monthly)}`];
    if (plan.threeMonths !== null && quarterly > 0) {
      parts.push(`${quarterly} every 3 months × ${formatPrice(plan.threeMonths)}`);
    }
    if (plan.year !== null && yearly > 0) {
      parts.push(`${yearly} for 12 months × ${formatPrice(plan.year)}`);
    }
    return {
      tier: planId,
      label: plan.label,
      color: plan.color,
      model: "subscription",
      price: plan.monthly,
      studentCount: subs.length,
      revenue: renewingMrr(subs),
      unitsLabel: parts.join(", "),
    };
  });

  const oneTime = ONE_TIME_PLAN_IDS.map((planId): TierBreakdown => {
    const plan = ONE_TIME_PLANS[planId];
    const sold = purchases30d.filter((p) => p.plan_id === planId);
    const bought = sold.length;
    return {
      tier: planId,
      label: plan.label,
      color: plan.color,
      model: "one_time",
      price: plan.price,
      studentCount: activeGrants.filter((g) => g.plan_id === planId).length,
      revenue: sold.reduce((n, p) => n + (p.paid_cents ?? plan.price * 100) / 100, 0),
      unitsLabel: `${bought} bought in the last 30 days × ${formatPrice(plan.price)}`,
    };
  });

  return [...renewing, ...oneTime];
}
