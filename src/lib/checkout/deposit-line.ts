/*
 * The lines read before paying when a Cohort seat opens later than it is paid (founder, 2026-12-28 and 2026-12-30): the
 * day everything in Pro opens, and what becomes of a Pro plan the student already has, or is about to
 * buy (pro-until-cohort.ts). Words: plans/opening-words.ts. Server only.
 */
import { GIVEN_PRO } from "@/lib/marketing/offer";
import { getPlan } from "@/lib/plans";
import { openingOf, programStartDay } from "@/lib/plans/cohort-opening";
import { proFromTutor } from "@/lib/plans/plan-data";
import {
  ifStaysUntilLine,
  proUntilClaimLine,
  proUntilCohortLine,
  seatPayWords,
  staysUntilLine,
} from "@/lib/plans/opening-words";
import { seatToClaim } from "./cohort-now";
import { billedByAnother } from "./billed-plans";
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
  const until = opening.at ? new Date(opening.at) : undefined;
  const names = input.student ? await billedPlanNames(input.student, until).catch(() => []) : [];
  const plan = names.length
    ? staysUntilLine(
        names,
        input.name ?? null,
        !input.name && (await billedByAnother(input.student!).catch(() => false))
      )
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
  if (!plan) return null;
  const year = term === "year";
  if (plan.cohortOpens) return proUntilCohortLine(plan.cohortOpens, name, year);
  // paid by a parent, and its link not opened yet: no account holds the seat, and the plan still ends with it
  const seat = await seatToClaim(studentClerkId).catch(() => null);
  if (!seat) return null;
  const opening = openingOf(
    {
      ...{ paidInFull: seat.full, monthWhenFull: true, opensAt: null },
      startDay: programStartDay(seat.programId),
    },
    new Date()
  );
  return opening.open ? proUntilClaimLine(name, year) : proUntilCohortLine(opening, name, year);
}

/** Before a student who has Pro from a tutor or a school pays for their own, or a parent does (`name`): what paying adds (2027-01-01: it was
 *  sold with no word about the Pro they had). Null for everyone else, and when the plan cannot be read. */
export async function givenProLine(
  studentClerkId: string,
  name: string | null = null
): Promise<string | null> {
  const plan = await getPlan(studentClerkId, undefined, undefined, {}).catch(() => null);
  if (!plan?.planIds.includes(GIVEN_PRO.id)) return null;
  const giver = proFromTutor(plan) ? "tutor" : "school";
  const has = name ? `${name} already has` : "You already have";
  return `${has} ${GIVEN_PRO.name} from ${name ? "their" : "your"} ${giver}. ${GIVEN_PRO.without[giver]}`;
}
