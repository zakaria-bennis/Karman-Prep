// ============================================================
// The SAT a Cohort purchase ends with (founder, 2026-12-09: "for cohorts, it ends when their cohort
// SAT date arrives"). The Cohort is one program ending on one SAT, so the student's own saved date
// neither extends it nor cuts it short. Private hours still follow the saved date (purchase-access.ts).
// Pure, safe anywhere.
// ============================================================
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { centralDay } from "@/lib/dates/test-day";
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

/** Every SAT a student's Cohort purchases could end with, read once for all of them. */
export interface CohortSats {
  /** `cohorts.sat_date` of the student's current Cohort classes (left_at empty). */
  classDays: readonly string[];
  /** The program SAT of each Cohort grant's own paid seat, by the grant's `source_ref`. */
  seatDays: Readonly<Record<string, string>>;
  /** How each of those seats was paid ("full", "installments"; null: not on record), by the same reference
   *  (full-payment.ts). A purchase with no seat reserved on the site is not in it. */
  payments?: Readonly<Record<string, string | null>>;
}

export const NO_COHORT_SATS: CohortSats = { classDays: [], seatDays: {} };

export function cohortSatsOf(input: {
  classSatDates: readonly (string | null | undefined)[];
  /** The paid seats behind the Cohort grants: the grant's `source_ref` and the seat's program. */
  seats: readonly {
    ref: string;
    programId: string | null | undefined;
    payment?: string | null;
  }[];
}): CohortSats {
  const seatDays: Record<string, string> = {};
  const payments: Record<string, string | null> = {};
  for (const seat of input.seats) {
    payments[seat.ref] = seat.payment ?? null;
    const day = programSatDate(seat.programId);
    // two seats on one reference keep the later SAT (errs toward the payer)
    if (day && !(seatDays[seat.ref] && seatDays[seat.ref] >= day)) seatDays[seat.ref] = day;
  }
  return { classDays: validDays(input.classSatDates), seatDays, payments };
}

/**
 * The SAT one Cohort purchase ends with: the latest of
 * - its own paid seat's program SAT, always: a seat paid in November for March is that March cohort
 *   whenever the student first claims it (the plan the seat link writes starts at the claim), and
 * - the student's other cohort SATs (classes, other seats) still on sale when the purchase was made:
 *   after the purchase's Central day, since a sale for a SAT stops at midnight Central as its day
 *   starts (checkout/sale-window.ts). So a purchase at 11 pm Central the Friday before (already
 *   Saturday in UTC) keeps that Saturday's SAT, and a class whose SAT had come by then is an earlier
 *   cohort: a finished class (nothing sets its left_at) never dates a Cohort bought again.
 * Moving a student to a later class extends it; to an earlier one does not cut it short, which errs
 * toward the payer. With no start, or an unreadable one, every SAT counts. Null when none is left: the
 * purchase then follows the saved date, as before.
 */
export function latestCohortSat(input: {
  own: readonly (string | null | undefined)[];
  others: readonly (string | null | undefined)[];
  startsAt: string | null;
}): string | null {
  const started = input.startsAt ? new Date(input.startsAt) : null;
  const day = started && !Number.isNaN(started.getTime()) ? centralDay(started) : null;
  const others = validDays(input.others).filter((d) => day === null || d > day);
  return validDays([...input.own, ...others]).at(-1) ?? null;
}

/** latestCohortSat for a Cohort grant, from the SATs read for the student (CohortSats). */
export function cohortSatFor(
  sats: CohortSats,
  purchase: { startsAt: string | null; sourceRef: string | null }
): string | null {
  const ref = purchase.sourceRef;
  const own = ref ? sats.seatDays[ref] : undefined;
  const otherSeats = Object.entries(sats.seatDays)
    .filter(([r]) => r !== ref)
    .map(([, d]) => d);
  return latestCohortSat({
    own: [own],
    others: [...sats.classDays, ...otherSeats],
    startsAt: purchase.startsAt,
  });
}
