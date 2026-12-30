// The SAT dates a student may pick at a moment: the official list (src/lib/sat-dates-static.ts, kept
// import-free for the local seed) plus the table's, on the one Central clock.
import { testDateOpen } from "@/lib/dates/test-day";
import { STATIC_SAT_DATES } from "@/lib/sat-dates-static";

/** Two dates the official list once guessed from the first-Saturday pattern, and the ones College Board
 *  then set, a week apart (its page read again 2026-12-28: March 6, May 1 and June 5). The table, or a
 *  student who chose one early, may still hold a wrong one. */
const GUESSED_WRONG: Readonly<Record<string, string>> = {
  "2027-03-13": "2027-03-06",
  "2027-10-02": "2027-10-09",
};

/** The real SAT date for one a student saved: itself, unless it was one of the two wrong guesses. */
export const realSatDate = (day: string): string => GUESSED_WRONG[day] ?? day;

const OFFICIAL = new Set(STATIC_SAT_DATES.map((d) => d.test_date));

/** Whether the day is one of the official SAT dates, not another test's. */
export const isSatDate = (day: string): boolean => OFFICIAL.has(realSatDate(day));

/** The SAT dates a student may pick at `now`: the table's, with every official date added and the two
 *  wrong guesses left out, in order. Only dates after today in Central (src/lib/dates/test-day.ts):
 *  the test day itself is not offered. */
export function upcomingSatDates(fromTable: readonly string[], now: Date | number): string[] {
  const all = new Set([
    ...fromTable.map((d) => d.slice(0, 10)),
    ...STATIC_SAT_DATES.map((d) => d.test_date),
  ]);
  return [...all].filter((d) => testDateOpen(d, now) && !(d in GUESSED_WRONG)).sort();
}
