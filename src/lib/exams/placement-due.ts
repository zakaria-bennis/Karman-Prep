/*
 * When a cohort student's placement exam is due (founder, 2026-11-28): "3 days before the week the
 * cohort starts (or the Sunday that week starts when they register late)". A week starts on Sunday, so
 * for a cohort whose first class is in the week of Monday, January 4, the week starts on Sunday,
 * January 3, and the exam is due on Thursday, December 31. A family that registers after that Thursday
 * has until the Sunday. One that registers after the Sunday (the cohort has begun) has until the day
 * they register. Pure: days are "YYYY-MM-DD" strings, worked out in UTC so no clock or zone moves them.
 */
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";

const DAY_MS = 86_400_000;
/** How many days before the cohort's week the exam is due. */
export const PLACEMENT_DAYS_BEFORE = 3;

const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The Sunday on or before a day. */
export function weekStartOf(day: string): string {
  const ms = toMs(day);
  return toDay(ms - new Date(ms).getUTCDay() * DAY_MS);
}

export interface PlacementDue {
  /** The day the placement exam is due, "YYYY-MM-DD". */
  due: string;
  /** Registered after the usual due day, so the later rule applies. */
  late: boolean;
}

/** The due day for a student who registered on `registered` for a cohort starting on `cohortStart`. */
export function placementDue(cohortStart: string, registered: string): PlacementDue {
  if (Number.isNaN(toMs(cohortStart)) || Number.isNaN(toMs(registered)))
    throw new Error("placementDue takes days as YYYY-MM-DD");
  const sunday = weekStartOf(cohortStart);
  const usual = toDay(toMs(sunday) - PLACEMENT_DAYS_BEFORE * DAY_MS);
  if (registered <= usual) return { due: usual, late: false };
  return { due: registered <= sunday ? sunday : registered, late: true };
}

/** "Thursday, December 31, 2026": every date shows its year (founder, 2026-11-25). */
export function formatDueDay(day: string): string {
  return new Date(toMs(day)).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The first-class day of a cohort by its id (offer.ts), or null for an SAT not yet chosen. */
export function cohortStartOf(programId: string | null): string | null {
  if (!programId) return null;
  return [MARCH_PROGRAM, ...NEXT_PROGRAMS].find((p) => p.id === programId)?.startDate ?? null;
}

/** A seat's due day: its cohort's rule from the day it was paid for. Null when its cohort is not
 *  chosen yet (the exam is then due before the first class, agreed with the family). */
export function seatPlacementDue(
  programId: string | null,
  paidAt: string | null,
  today: string
): PlacementDue | null {
  const start = cohortStartOf(programId);
  return start ? placementDue(start, (paidAt ?? today).slice(0, 10)) : null;
}
