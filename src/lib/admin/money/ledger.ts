// ============================================================
// The money ledger behind /admin/revenue, rebuilt from what the
// Stripe webhook writes to Supabase:
//   · subscriptions (Pro, Tutor affiliate): one charge at the
//     start and at every renewal (monthly, or every 3 months)
//     until cancelled; the latest cycle of a past-due
//     subscription is unpaid and left out. Pro's 12-month term
//     is one charge and never renews.
//   · plan_grants purchases (Cohort, Private 10, Private 20): one
//     charge on the day bought, or for a Cohort seat on the
//     instalment plan, the deposit and each $300 payment on its
//     date (cohort-installments.ts sets the dates).
//     A purchase refunded in full stays, at what was given back:
//     the sale on its day, the refund on its own.
//   · refunds: subtracted on the day issued.
// These are the amounts Stripe should have charged, not a read
// of Stripe itself: a declined renewal that later recovered, a
// coupon or a proration would differ. See the page's "Where the
// numbers come from" note for the swap-in.
// Prices come from ./_economics (which reads offer.ts).
// ============================================================

import { notRunning } from "@/lib/reserve/programs";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import {
  cohortBillingAnchor,
  cohortStartDate,
  type CohortPayment,
} from "@/lib/integrations/stripe/cohort-installments";
import {
  ONE_TIME_PLANS,
  isOneTimePlan,
  isRenewingPlan,
  monthlyValue,
  paymentFor,
  termOf,
} from "./economics";
import { addMonths } from "./time";

/** Plan families the revenue chart is split by (Private 10 and 20 share one). */
export const FAMILIES = ["pro", "tutor-affiliate", "cohort", "private"] as const;
export type Family = (typeof FAMILIES)[number];

export interface RawSub {
  userId: string;
  planId: string;
  /** "month", "quarter" or "year" */
  term: string;
  status: string;
  createdAt: string;
  canceledAt: string | null;
  trialEnd?: string | null;
  name?: string | null;
  email?: string | null;
}

export interface RawPurchase {
  userId: string;
  planId: string;
  createdAt: string;
  expiresAt: string | null;
  /** Cohort only: paid at once or by deposit and instalments. Null when not recorded. */
  payment: CohortPayment | null;
  /** Cohort only: the class the seat is in (offer.ts), when its reservation says so. */
  programId?: string | null;
  /** Refunded in full and taken back: what it had cost, in cents. `expiresAt` is then the day it ended. */
  refundedCents?: number;
  /** What was paid, when not the plan's own price (a Private order with its own hours or discount). */
  paidCents?: number;
}

export interface RawRefund {
  amountCents: number;
  issuedAt: string;
  reason: string | null;
}

/** "first" is a subscription's first payment, a new sale; "renewal" is each one after it. */
export type ChargeKind = "first" | "renewal" | "one_time" | "deposit" | "installment" | "booked";

export interface Charge {
  at: number;
  amount: number;
  planId: string;
  family: Family;
  userId: string;
  kind: ChargeKind;
}

/** Statuses Stripe never collected a payment for. */
const NEVER_PAID = new Set(["incomplete", "incomplete_expired"]);
/** Statuses whose latest renewal failed. */
const UNPAID_NOW = new Set(["past_due", "unpaid"]);
/** Stripe can end a plan a little after its free days do, and nothing was paid then. */
const LATE = 3_600_000;

/** A renewing subscription Stripe collected at least one payment for: past its free days, and not ended
 *  with them. */
export function everPaid(sub: RawSub): boolean {
  if (!isRenewingPlan(sub.planId) || NEVER_PAID.has(sub.status) || sub.status === "trialing")
    return false;
  return !(ms(sub.canceledAt) <= ms(sub.trialEnd) + LATE);
}

/** When its first payment was due: the end of its free days, or the day it began. */
function payingFrom(sub: RawSub): number {
  const created = ms(sub.createdAt);
  const trialEnd = ms(sub.trialEnd);
  return trialEnd > created ? trialEnd : created;
}

export function familyOf(planId: string): Family | null {
  if (planId === "private-10" || planId === "private-20") return "private";
  if (planId === "cohort" || isRenewingPlan(planId)) return planId as Family;
  return null;
}

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);

/** Every payment a renewing subscription made up to `now`. */
export function subscriptionCharges(sub: RawSub, now: number): Charge[] {
  if (!isRenewingPlan(sub.planId) || !everPaid(sub)) return [];
  const first = payingFrom(sub);
  const canceled = ms(sub.canceledAt);
  const end = Math.min(now, Number.isFinite(canceled) ? canceled : Infinity);
  const term = termOf(sub.planId, sub.term);
  const every = term === "quarter" ? 3 : 1;
  // The 12-month term is paid once and does not renew.
  const payments = term === "year" ? 1 : Infinity;
  const amount = paymentFor(sub.planId, sub.term);
  const out: Charge[] = [];
  for (let k = 0; k < payments; k++) {
    const at = addMonths(first, k * every);
    // A charge on the cancel instant itself never happened.
    if (at > end || (Number.isFinite(canceled) && at >= canceled)) break;
    out.push({
      at,
      amount,
      planId: sub.planId,
      family: sub.planId,
      userId: sub.userId,
      kind: k === 0 ? "first" : "renewal",
    });
  }
  // The payment page takes the first one, unless free days came before it: then it can fail too.
  if (UNPAID_NOW.has(sub.status) && (out.length > 1 || sub.trialEnd)) out.pop();
  return out;
}

/** The instalment dates of a cohort seat bought on the deposit plan (deposit excluded), on the same rule
 *  as Stripe's schedule (installment-schedule.ts): from the seat's own class, two weeks apart, and none
 *  for a class that does not run. */
export function installmentDates(boughtAt: number, programId?: string | null): number[] {
  if (notRunning(programId)) return [];
  const bought = new Date(boughtAt);
  const anchor = cohortBillingAnchor(bought, cohortStartDate(programId, bought));
  const first = anchor === null ? boughtAt : anchor * 1000;
  const { count, everyWeeks } = MARCH_PROGRAM.installments;
  return Array.from({ length: count }, (_, k) => first + k * everyWeeks * 7 * 86_400_000);
}

/** What a one-time purchase has paid up to `now`. */
export function purchaseCharges(p: RawPurchase, now: number): Charge[] {
  if (!isOneTimePlan(p.planId)) return [];
  const at = ms(p.createdAt);
  if (!Number.isFinite(at) || at > now) return [];
  const family = familyOf(p.planId) as Family;
  const base = { planId: p.planId, family, userId: p.userId };
  if (p.refundedCents !== undefined)
    return [{ ...base, at, amount: p.refundedCents / 100, kind: "one_time" }];
  if (p.planId === "cohort" && p.payment === "installments") {
    const out: Charge[] = [{ ...base, at, amount: MARCH_PROGRAM.depositAmount, kind: "deposit" }];
    for (const due of installmentDates(at, p.programId)) {
      if (due <= now) {
        out.push({
          ...base,
          at: due,
          amount: MARCH_PROGRAM.installments.amount,
          kind: "installment",
        });
      }
    }
    return out;
  }
  // Not recorded: counted at the full price on the day bought, and marked so.
  const kind: ChargeKind = p.planId === "cohort" && p.payment === null ? "booked" : "one_time";
  return [
    { ...base, at, amount: (p.paidCents ?? ONE_TIME_PLANS[p.planId].price * 100) / 100, kind },
  ];
}

/** Every charge, oldest first. */
export function ledger(subs: RawSub[], purchases: RawPurchase[], now: number): Charge[] {
  return [
    ...subs.flatMap((s) => subscriptionCharges(s, now)),
    ...purchases.flatMap((p) => purchaseCharges(p, now)),
  ].sort((a, b) => a.at - b.at);
}

/** Whether a subscription was paying at instant t. Free days are not paid for. At or
 *  after `now`, only active counts. */
export function liveAt(sub: RawSub, t: number, now: number): boolean {
  if (!everPaid(sub)) return false;
  if (t >= now) return sub.status === "active";
  const canceled = ms(sub.canceledAt);
  return payingFrom(sub) <= t && (!Number.isFinite(canceled) || canceled > t);
}

/** Monthly recurring revenue at instant t, in dollars (a 3-month plan counts a third a month, a
 *  12-month plan a twelfth). */
export function mrrAt(subs: RawSub[], t: number, now: number): number {
  let total = 0;
  for (const s of subs) {
    if (liveAt(s, t, now) && isRenewingPlan(s.planId)) total += monthlyValue(s.planId, s.term);
  }
  return Math.round(total);
}

export function subscribersAt(subs: RawSub[], t: number, now: number): number {
  return subs.filter((s) => liveAt(s, t, now)).length;
}

/** A purchase grant still open at instant t. */
export function holdsAt(p: RawPurchase, t: number): boolean {
  const exp = ms(p.expiresAt);
  return isOneTimePlan(p.planId) && ms(p.createdAt) <= t && (!Number.isFinite(exp) || exp > t);
}

/** Distinct people paying at instant t: a live subscription or an open one-time plan. */
export function payingCustomersAt(
  subs: RawSub[],
  purchases: RawPurchase[],
  t: number,
  now: number
): number {
  const ids = new Set<string>();
  for (const s of subs) if (liveAt(s, t, now)) ids.add(s.userId);
  for (const p of purchases) if (holdsAt(p, Math.min(t, now))) ids.add(p.userId);
  return ids.size;
}

/** When each paying person first paid (a subscription's first payment or a purchase). */
export function firstPaidAt(subs: RawSub[], purchases: RawPurchase[]): Map<string, number> {
  const first = new Map<string, number>();
  const see = (id: string, at: number) => {
    if (!Number.isFinite(at)) return;
    const cur = first.get(id);
    if (cur === undefined || at < cur) first.set(id, at);
  };
  for (const s of subs) {
    if (everPaid(s)) see(s.userId, payingFrom(s));
  }
  for (const p of purchases) if (isOneTimePlan(p.planId)) see(p.userId, ms(p.createdAt));
  return first;
}

/** Subscriptions that ended in [from, to). */
export function cancellationsIn(subs: RawSub[], from: number, to: number): RawSub[] {
  return subs.filter((s) => {
    if (!everPaid(s)) return false;
    const c = ms(s.canceledAt);
    return Number.isFinite(c) && c >= from && c < to;
  });
}

/**
 * Monthly churn over a window: subscriptions that ended in it, over the subscriber-months
 * lived in it (each subscription counts the part of the window it was live for, in 30-day
 * months). For a steady month this is cancellations over subscribers; over 12 months of
 * growth it stays a true monthly rate. Null when nobody was subscribed in the window.
 */
export function monthlyChurn(subs: RawSub[], from: number, to: number): number | null {
  let exposure = 0;
  for (const s of subs) {
    if (!everPaid(s)) continue;
    const start = Math.max(from, payingFrom(s));
    const c = ms(s.canceledAt);
    const end = Math.min(to, Number.isFinite(c) ? c : Infinity);
    if (end > start) exposure += (end - start) / (30 * 86_400_000);
  }
  if (exposure <= 0) return null;
  return Math.min(1, cancellationsIn(subs, from, to).length / exposure);
}

/** LTV of a subscriber: average monthly revenue over monthly churn. Null without churn. */
export function lifetimeValue(
  mrr: number,
  subscribers: number,
  churn: number | null
): number | null {
  if (!churn || subscribers === 0 || mrr === 0) return null;
  return Math.round(mrr / subscribers / churn);
}
