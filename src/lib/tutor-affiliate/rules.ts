// ============================================================
// Tutor affiliate plan — pure rules (no I/O).
//
// A tutor pays $199 a month. Their code gives up to 40 students (TUTOR_AFFILIATE_PLAN.maxStudents)
// the Practice plan free while the subscription is active. The
// database enforces each tutor's seat cap race-safely
// (supabase/migrations/20261108043000_tutor_affiliate.sql; 40 since
// 20261130300100); these
// rules decide what depends on the subscription and on codes.
// ============================================================

import { TUTOR_AFFILIATE_PLAN } from "@/lib/marketing/offer";

export const AFFILIATE_SEAT_LIMIT: number = TUTOR_AFFILIATE_PLAN.maxStudents;

/** "active": the code grants Practice. "lapsed": students are on Free. */
export type AffiliateAccess = "active" | "lapsed";

/**
 * The tutor's $199 subscription lives in the pricing work's
 * `subscriptions` table (plan "tutor-affiliate"). Same rule as
 * isSubscriptionActive in src/lib/plans/resolve.ts, so a tutor's page and
 * their students' access always agree: active and trialing count, and a
 * failed payment (past_due) still counts until the paid period ends.
 */
export function affiliateAccess(
  subscription: { status: string; currentPeriodEnd: string | null } | null,
  now: Date = new Date()
): AffiliateAccess {
  if (!subscription) return "lapsed";
  if (subscription.status === "active" || subscription.status === "trialing") return "active";
  if (
    subscription.status === "past_due" &&
    subscription.currentPeriodEnd !== null &&
    Date.parse(subscription.currentPeriodEnd) > now.getTime()
  ) {
    return "active";
  }
  return "lapsed";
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
