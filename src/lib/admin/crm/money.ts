// ============================================================
// Admin CRM: what a contact has paid, estimated from local rows.
// The database keeps no payment amounts (only refunds), so a
// subscription counts its list price once per billing period
// started, and a one-time purchase counts its list price. Prices
// come from offer.ts. Stripe holds the exact amounts.
// ============================================================

import {
  MARCH_PROGRAM,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  TUTOR_AFFILIATE_PLAN,
} from "@/lib/marketing/offer";
import type { PlanId } from "@/lib/admin/plans";
import type { CrmSubscription } from "./types";

const dollars = (n: number) => Math.round(n * 100);

/** List price in cents of one billing period ("month", "quarter" or "year"), or null when unknown.
 *  Practice is not sold, so an old Practice subscription has no list price. */
export function subscriptionPeriodCents(planId: PlanId | null, term: string | null): number | null {
  if (planId === "pro") {
    if (term === "year") return dollars(PRO_PLAN.year);
    return dollars(term === "quarter" ? PRO_PLAN.threeMonths : PRO_PLAN.monthly);
  }
  if (planId === "tutor-affiliate" && term !== "quarter" && term !== "year")
    return dollars(TUTOR_AFFILIATE_PLAN.monthly);
  return null;
}

/** List price in cents of a one-time plan, or null. */
export function purchaseCents(planId: PlanId | null): number | null {
  if (planId === MARCH_PROGRAM.planId) return dollars(MARCH_PROGRAM.price);
  const pkg = PRIVATE_PACKAGES.find((p) => p.id === planId);
  return pkg ? dollars(pkg.price) : null;
}

/** Whole calendar months from a to b (b on or after a). */
export function monthsBetween(a: Date, b: Date): number {
  let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (b.getUTCDate() < a.getUTCDate()) m -= 1;
  return Math.max(0, m);
}

const NEVER_PAID = new Set(["incomplete", "incomplete_expired"]);

/** Billing periods a subscription has started: the first payment, then one per period. The 12-month
 *  term is one payment that does not renew, so it never counts more than one. */
export function periodsStarted(sub: CrmSubscription, now: Date): number {
  if (NEVER_PAID.has(sub.status) || sub.status === "trialing" || !sub.createdAt) return 0;
  const created = Date.parse(sub.createdAt);
  const trial = sub.trialEnd ? Date.parse(sub.trialEnd) : NaN;
  const start = new Date(Number.isFinite(trial) && trial > created ? trial : created);
  // ended with its free days (Stripe can be a little late): nothing was paid
  if (sub.canceledAt && Date.parse(sub.canceledAt) <= trial + 3_600_000) return 0;
  const endMs = Math.min(
    sub.canceledAt ? Date.parse(sub.canceledAt) : now.getTime(),
    now.getTime()
  );
  if (start.getTime() > endMs) return 0;
  if (sub.billingTerm === "year") return 1;
  const months = monthsBetween(start, new Date(endMs));
  return Math.floor(months / (sub.billingTerm === "quarter" ? 3 : 1)) + 1;
}

export { formatCents } from "./format";
