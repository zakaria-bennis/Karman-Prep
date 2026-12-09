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

const latest = (days: readonly (string | null | undefined)[]): string | null =>
  days
    .map((d) => (d ? d.slice(0, 10) : null))
    .filter((d): d is string => !!d && SAT_DATE_PATTERN.test(d))
    .sort()
    .at(-1) ?? null;

/**
 * The student's cohort SAT: the latest of the SAT dates of the Cohort classes they are in and of the
 * programs their paid seats are for. Moving a student to a later class extends it; a class that has
 * finished (nothing sets its left_at) never cuts short a newer seat paid for a later cohort, and moving
 * to an earlier class does not cut it short either, which errs toward the payer (independent review of
 * PR 525). Null when neither is known, and the purchase then follows the saved date, as before.
 */
export function cohortSatDate(input: {
  /** `cohorts.sat_date` of the student's current Cohort classes (left_at empty). */
  classSatDates: readonly (string | null | undefined)[];
  /** `seat_reservations.program_id` of the paid seats behind the student's Cohort grants. */
  programIds: readonly (string | null | undefined)[];
}): string | null {
  return latest([...input.classSatDates, ...input.programIds.map(programSatDate)]);
}
