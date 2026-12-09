// ============================================================
// The SAT a Cohort purchase ends with (founder, 2026-12-09: "for cohorts, it ends when their cohort
// SAT date arrives"). The Cohort is one program ending on one SAT, so the student's own saved date
// neither extends it nor cuts it short. Private hours still follow the saved date (purchase-access.ts).
// Pure, safe anywhere.
// ============================================================
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { SAT_DATE_PATTERN } from "./purchase-access";

/** Each program's SAT (offer.ts), by the program id a seat reservation records. */
const PROGRAM_SAT: ReadonlyMap<string, string> = new Map(
  [MARCH_PROGRAM, ...NEXT_PROGRAMS].map((p) => [p.id, p.satDate])
);

/** A program's SAT day, or null for a seat whose program is not settled ("undecided") or unknown. */
export const programSatDate = (programId: string | null | undefined): string | null =>
  (programId && PROGRAM_SAT.get(programId)) || null;

const validDays = (days: readonly (string | null | undefined)[]): string[] =>
  [
    ...new Set(
      days
        .map((d) => (d ? d.slice(0, 10) : null))
        .filter((d): d is string => !!d && SAT_DATE_PATTERN.test(d))
    ),
  ].sort();

/**
 * Every SAT the student's Cohort could end with: the SAT dates of the Cohort classes they are in and of
 * the programs their paid seats are for, oldest first. Which one dates a given purchase is cohortSatFor.
 */
export function cohortSatDays(input: {
  /** `cohorts.sat_date` of the student's current Cohort classes (left_at empty). */
  classSatDates: readonly (string | null | undefined)[];
  /** `seat_reservations.program_id` of the paid seats behind the student's Cohort grants. */
  programIds: readonly (string | null | undefined)[];
}): string[] {
  return validDays([...input.classSatDates, ...input.programIds.map(programSatDate)]);
}

/**
 * The SAT one Cohort purchase ends with: the latest of the student's cohort SATs that had not yet come
 * when the purchase started (its SAT day after the purchase's own day, UTC). A class whose SAT had
 * already passed, or was that very day, is an earlier cohort, not this purchase's: a finished class
 * (nothing sets its left_at) never dates a Cohort bought again for a later SAT (review of the admin's
 * To place change, 2026-12-09). Moving a student to a later class extends it; moving to an earlier one
 * does not cut it short, which errs toward the payer. Null when none is left: the purchase then follows
 * the saved date, as before.
 */
export function cohortSatFor(days: readonly string[], startsAt: string): string | null {
  const started = new Date(startsAt);
  if (Number.isNaN(started.getTime())) return validDays(days).at(-1) ?? null;
  const day = started.toISOString().slice(0, 10);
  return (
    validDays(days)
      .filter((d) => d > day)
      .at(-1) ?? null
  );
}
