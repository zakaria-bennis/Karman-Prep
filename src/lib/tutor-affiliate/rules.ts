// ============================================================
// Tutor affiliate plan — pure rules (no I/O).
//
// A tutor pays $199 a month. Their code gives up to 40 students (TUTOR_AFFILIATE_PLAN.maxStudents)
// Pro free while the subscription is active. The
// database enforces each tutor's seat cap race-safely
// (supabase/migrations/20261108043000_tutor_affiliate.sql; 40 since
// 20261130300100); these
// rules decide what depends on the subscription and on codes.
// ============================================================

import { TUTOR_AFFILIATE_PLAN } from "@/lib/marketing/offer";

export const AFFILIATE_SEAT_LIMIT: number = TUTOR_AFFILIATE_PLAN.maxStudents;

/** "active": the code grants Practice. "lapsed": students are on Free. */
export type AffiliateAccess = "active" | "lapsed";

/** Days a tutor's plan, and their students' Pro, stay on after a renewal fails (founder, 2026-12-28). */
export const TUTOR_GRACE_DAYS = 3;

/** What a tutor plan's grace days are read from. */
export interface TutorPlanDates {
  currentPeriodEnd: string | null;
  createdAt?: string | null;
  trialEnd?: string | null;
}

/** The last day of a plan its tutor has canceled (ISO), or null while it renews. */
export const tutorPlanEndsAt = (
  sub: Pick<TutorPlanDates, "currentPeriodEnd"> & {
    cancelAtPeriodEnd?: boolean | null;
    cancelAt?: string | null;
  }
): string | null => sub.cancelAt ?? (sub.cancelAtPeriodEnd ? sub.currentPeriodEnd : null);

const DAY = 86_400_000;

/** A card that already had its free days pays when the plan is made (billing/one-trial.ts). When that payment,
 *  due at `due`, is refused, nothing was ever paid and no renewal failed: there are no grace days. The month
 *  not paid for is counted back to within a few days, and the next one is weeks away. */
export function neverBegan(
  sub: Pick<TutorPlanDates, "createdAt" | "trialEnd">,
  due: number
): boolean {
  const ended = Date.parse(sub.trialEnd ?? "");
  const made = Date.parse(sub.createdAt ?? "");
  return Math.abs(ended - made) < DAY && Math.abs(due - ended) < 4 * DAY;
}

/**
 * When a tutor plan whose renewal failed stops, or null when it has no grace days. Stripe has already moved the period on to the month that
 * was not paid for, so the payment was due where that month began: a month before its end. A month that ends
 * on its last day may have begun on the last day of the one before, so it is counted from there.
 */
export function tutorGraceEndsAt(sub: TutorPlanDates): string | null {
  const end = sub.currentPeriodEnd === null ? NaN : Date.parse(sub.currentPeriodEnd);
  if (Number.isNaN(end)) return null;
  const due = new Date(end);
  const day = due.getUTCDate();
  const lastOf = (monthsOn: number) =>
    new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth() + monthsOn, 0)).getUTCDate();
  const before = lastOf(0);
  const start = day === lastOf(1) ? before : Math.min(day, before);
  due.setUTCMonth(due.getUTCMonth() - 1, start);
  if (neverBegan(sub, due.getTime())) return null;
  due.setUTCDate(due.getUTCDate() + TUTOR_GRACE_DAYS);
  return due.toISOString();
}

/**
 * The tutor's $199 subscription lives in the pricing work's `subscriptions` table (plan
 * "tutor-affiliate"). The one rule for a tutor's page, their students' access (src/lib/plans/resolve.ts)
 * and the admin's lists: active and trialing count, and a failed payment (past_due) counts for
 * TUTOR_GRACE_DAYS more, unless it was the very first.
 */
export function affiliateAccess(
  subscription: ({ status: string } & TutorPlanDates) | null,
  now: Date = new Date()
): AffiliateAccess {
  if (!subscription) return "lapsed";
  if (subscription.status === "active" || subscription.status === "trialing") return "active";
  if (subscription.status !== "past_due") return "lapsed";
  const until = tutorGraceEndsAt(subscription);
  return until !== null && Date.parse(until) > now.getTime() ? "active" : "lapsed";
}

/** When a plan that is off now stopped giving Pro: the dispute that paused it, or the grace days after the
 *  renewal that was refused and never paid, whichever came first. */
export function stoppedAtOf(
  sub: Pick<TutorPlanDates, "createdAt" | "trialEnd">,
  since: { held: string | null; refused: string | null }
): string | null {
  const due = Date.parse(since.refused ?? "");
  const unpaid = due + (neverBegan(sub, due) ? 0 : TUTOR_GRACE_DAYS * DAY);
  const days = [Date.parse(since.held ?? ""), unpaid].filter((t) => !Number.isNaN(t));
  return days.length ? new Date(Math.min(...days)).toISOString() : null;
}

/** Whether a tutor plan gave students Pro at a moment gone by, from its row as it stands now. `stoppedAt`: for a
 *  plan that is paused or unpaid now, the day it stopped (./stopped.ts); without it, it is taken as off then too. */
export function affiliateRanAt(
  sub: {
    status: string;
    canceledAt?: string | null;
    stoppedAt?: string | null;
  } & TutorPlanDates,
  at: string
): boolean {
  const then = Date.parse(at);
  const after = (day: string | null | undefined) => !!day && Date.parse(day) > then;
  if (sub.createdAt && after(sub.createdAt)) return false;
  // the free days count, whatever became of the first payment
  if (after(sub.trialEnd) && !(sub.canceledAt && !after(sub.canceledAt))) return true;
  if (sub.status === "canceled") return after(sub.canceledAt ?? sub.currentPeriodEnd);
  if (sub.status === "paused" || sub.status === "unpaid") return after(sub.stoppedAt);
  return affiliateAccess(sub, new Date(then)) === "active";
}

/**
 * Who may pay for the tutor plan. It belongs to an account with no other Karman role and no student
 * plan of its own: a new account (still a plain student record, or no record yet) or a tutor coming
 * back. `held` is what the account holds now (getPlan's sources); the testing switch's pick and a
 * tutor plan of its own do not count. Checked before Stripe opens, so nobody pays and is then refused.
 */
export function mayBuyTutorPlan(
  role: string | null,
  held: readonly { kind: string; planId: string }[]
): boolean {
  if (role === "affiliate_tutor") return true;
  if (role !== null && role !== "student") return false;
  return held.every((source) => source.kind === "tester" || source.planId === "tutor-affiliate");
}

export type AffiliateCapability =
  | "view_roster"
  | "view_progress"
  | "assign"
  | "remove"
  | "regenerate_code";

/**
 * What a tutor may do with their own students. A lapsed tutor keeps
 * the roster (so they can see who is waiting) and may remove students,
 * which frees seats for when they restart.
 */
export function affiliateCapabilities(access: AffiliateAccess): ReadonlySet<AffiliateCapability> {
  if (access === "active") {
    return new Set(["view_roster", "view_progress", "assign", "remove", "regenerate_code"]);
  }
  return new Set(["view_roster", "remove"]);
}

// ── Codes ─────────────────────────────────────────────────────
// Eight characters from a 32-letter alphabet without I, O, 0 or 1,
// shown as XXXX-XXXX. 32^8 ≈ 1.1 trillion codes, so guessing one is
// impractical. 256 is a multiple of 32, so byte % 32 has no bias.

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

/** Canonical "ABCD-EFGH", or null when the input can't be a code. */
export function normalizeAffiliateCode(input: string): string | null {
  const compact = input.toUpperCase().replace(/[\s-]/g, "");
  if (compact.length !== CODE_LENGTH) return null;
  for (const ch of compact) {
    if (!CODE_ALPHABET.includes(ch)) return null;
  }
  return `${compact.slice(0, 4)}-${compact.slice(4)}`;
}

export function generateAffiliateCode(
  randomBytes: (length: number) => Uint8Array = (length) =>
    crypto.getRandomValues(new Uint8Array(length))
): string {
  const bytes = randomBytes(CODE_LENGTH);
  let compact = "";
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    compact += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${compact.slice(0, 4)}-${compact.slice(4)}`;
}

// ── Seats ─────────────────────────────────────────────────────

export interface SeatSummary {
  used: number;
  limit: number;
  remaining: number;
  full: boolean;
}

export function seatSummary(used: number, limit: number = AFFILIATE_SEAT_LIMIT): SeatSummary {
  const remaining = Math.max(0, limit - used);
  return { used, limit, remaining, full: remaining === 0 };
}
