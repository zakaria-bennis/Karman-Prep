import "server-only";
/*
 * An SAT near whose score day is not in Karman (sat-scores-out.ts): the emails that scores are out would stay unsent
 * and nobody would know. A day is never guessed, so Today asks for it.
 */
import { addDayKey } from "@/lib/dates/calendar-days";
import { centralDay } from "@/lib/dates/test-day";
import { sayDay } from "@/lib/pro-guarantee/words";
import { STATIC_SAT_DATES } from "@/lib/sat-dates-static";
import { SCORES_OUT } from "@/lib/sat-scores-out";
import type { Need } from "./needs-types";

/** Asked from this many days before the SAT, when College Board has long listed it. */
const BEFORE = 30;
/** And to this many after: by then the scores have come out. */
const AFTER = 16;

export async function scoreDays(now: number): Promise<Need[]> {
  const today = centralDay(new Date(now));
  return STATIC_SAT_DATES.map((d) => d.test_date)
    .filter(
      (sat) =>
        !SCORES_OUT[sat] && today >= addDayKey(sat, -BEFORE) && today <= addDayKey(sat, AFTER)
    )
    .map((sat) => ({
      kind: "broken",
      id: `broken:score-day-${sat}`,
      title: "A score day is missing",
      detail: `The SAT of ${sayDay(sat)}`,
      at: `${addDayKey(sat, -BEFORE)}T12:00:00.000Z`,
      late: today > sat,
      said: `Karman doesn't know the day College Board gives out these scores, so no student or parent will be emailed that they are out. Tell Claude: "Add the score day for the SAT of ${sayDay(sat)}."`,
      page: "/admin/emails",
      pageWord: "Emails",
    }));
}
