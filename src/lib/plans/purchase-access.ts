// ============================================================
// How long a one-time purchase (cohort, private-10, private-20) opens
// its plan (founder, 2026-11-08): until its SAT day is over. For Private
// hours that is the date access-date.ts works out from the ones the student
// saved (founder, 2026-12-28); with no date, access stays open until one is
// set. The Cohort ends with its own SAT instead (founder, 2026-12-09;
// cohort-sat.ts). Pure, safe anywhere.
// ============================================================

import { GUARANTEE } from "@/lib/marketing/offer";

/** A `date` column as Postgres returns it. */
export const SAT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const HOUR = 3_600_000;
/**
 * The SAT day is over once it is over in every time zone (UTC-12), so no
 * student loses access before their own SAT day ends.
 */
const HOURS_AFTER_UTC_MIDNIGHT = 24 + 12;

/**
 * When a purchase stops counting: the end of the SAT day everywhere, 12:00
 * UTC on the day after the SAT. Null while the student has no SAT date.
 */
export function purchaseAccessEndsAt(satTestDate: string | null): string | null {
  if (satTestDate === null) return null;
  const midnightUtc = Date.parse(`${satTestDate}T00:00:00.000Z`);
  if (!SAT_DATE_PATTERN.test(satTestDate) || Number.isNaN(midnightUtc))
    throw new Error("The SAT date must be YYYY-MM-DD");
  return new Date(midnightUtc + HOURS_AFTER_UTC_MIDNIGHT * HOUR).toISOString();
}

/** True while there is no SAT date, or until the SAT day is over. */
export function isPurchaseAccessOpen(satTestDate: string | null, now: Date): boolean {
  const endsAt = purchaseAccessEndsAt(satTestDate);
  return endsAt === null || Date.parse(endsAt) > now.getTime();
}

/** True while a guarantee claim on the SAT of `satDay` may still be made: its score report goes in through day
 *  GUARANTEE.claimDays after the test, in every time zone. With no SAT day the purchase is still open, so its
 *  claim is too. A report is judged by the moment it was sent, never by the day its claim is read. */
export function isClaimOpen(satDay: string | null, now: Date): boolean {
  if (!satDay) return true;
  const day = satDay.slice(0, 10);
  if (!SAT_DATE_PATTERN.test(day)) return false;
  const last = new Date(Date.parse(`${day}T12:00:00Z`) + GUARANTEE.claimDays * 24 * HOUR);
  return isPurchaseAccessOpen(last.toISOString().slice(0, 10), now);
}
