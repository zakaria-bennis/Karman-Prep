/*
 * The lines read before paying when a Cohort seat opens later than it is paid (founder, 2026-12-28 and 2026-12-30): the
 * day everything in Pro opens, and what becomes of a Pro plan the student already has, or is about to
 * buy (pro-until-cohort.ts). Words: plans/opening-words.ts. Server only.
 */
import { getPlan } from "@/lib/plans";
import { openingOf } from "@/lib/plans/cohort-opening";
import {
  ifStaysUntilLine,
  proUntilCohortLine,
  seatPayWords,
  staysUntilLine,
} from "@/lib/plans/opening-words";
import { billedPlanNames } from "./package-rules";

/** Before a seat is paid, in full or with the deposit. `student`: whose plan it is, when known; `name`: their first name when a
 *  parent pays; `unsure`: a parent whose student's plans cannot be named. Null when this seat opens at
 *  once (its class is that near): the usual line then speaks. */
export async function seatOpensLine(input: {
  full: boolean;
  /** The first class day: their class's, or the cohort's on sale. */
  startDay: string | null;
  student: string | null;
  name?: string | null;
  unsure?: boolean;
  now?: Date;
}): Promise<string | null> {
  const openingIf = (paidInFull: boolean) =>
    openingOf(
      {
        paidInFull,
        monthWhenFull: true,
        startDay: input.startDay,
        opensAt: null,
      },
      input.now ?? new Date()
    );
  const opening = openingIf(input.full);
  if (opening.open) return null;
  // a failed read says nothing of a plan rather than stop the payment
  const names = input.student ? await billedPlanNames(input.student).catch(() => []) : [];
  const plan = names.length
    ? staysUntilLine(names, input.name ?? null)
    : input.unsure
      ? ifStaysUntilLine(input.name ?? null)
      : null;
  return [seatPayWords(opening, openingIf(true).open), plan].filter(Boolean).join(" ");
}

/** Before a student whose Cohort seat has not opened yet pays for Pro. Null for everyone else, and when
 *  the plan cannot be read. */
export async function proBesideSeatLine(
  studentClerkId: string,
  term: string | undefined,
  name: string | null = null
): Promise<string | null> {
  const plan = await getPlan(studentClerkId, undefined, undefined, {}).catch(() => null);
  return plan?.cohortOpens ? proUntilCohortLine(plan.cohortOpens, name, term === "year") : null;
}
