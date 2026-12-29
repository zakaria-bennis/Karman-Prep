// ============================================================
// The cohort's instalment plan (founder, 2026-11-08): a $95 deposit at
// checkout (the card is saved), then three payments of $300, two weeks apart
// ($95 + 3 x $300 = $995). The webhook creates a Stripe subscription
// schedule for the payments: six weeks from the cohort's first class day,
// ending by itself (installment-schedule.ts). Test mode tonight.
// ============================================================

import { FIRST_COHORT, MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { openPrograms } from "@/lib/reserve/programs";

/** How a cohort seat is paid: $995 at once, or the deposit and three payments. */
export const COHORT_PAYMENT_OPTIONS = ["full", "installments"] as const;
export type CohortPayment = (typeof COHORT_PAYMENT_OPTIONS)[number];

const DAY_SECONDS = 24 * 60 * 60;

/**
 * The first class day (YYYY-MM-DD) of the cohort a seat was reserved in, from the checkout's
 * `programId` (offer.ts). A family that had not settled on an SAT ("undecided"), and a checkout from
 * before the id was kept, pay on the dates of the first cohort still open on the day they paid.
 */
export function cohortStartDate(programId: string | null | undefined, paidOn = new Date()): string {
  const program = [MARCH_PROGRAM, ...NEXT_PROGRAMS].find((p) => p.id === programId);
  return (program ?? openPrograms(paidOn)[0] ?? FIRST_COHORT).startDate;
}

/**
 * The first $300 payment date, as Unix seconds: the cohort's start date (noon UTC), when it
 * is more than two days away. Null once the cohort has started: the first payment is then
 * charged with the deposit. Pass the family's own cohort's start (cohortStartDate).
 */
export function cohortBillingAnchor(
  now: Date = new Date(),
  startDate: string = FIRST_COHORT.startDate
): number | null {
  const start = Date.parse(`${startDate}T12:00:00Z`);
  if (Number.isNaN(start)) return null;
  return start - now.getTime() > 2 * DAY_SECONDS * 1000 ? Math.floor(start / 1000) : null;
}
