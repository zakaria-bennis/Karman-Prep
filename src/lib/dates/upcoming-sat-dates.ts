// The SAT dates a student may pick at a moment: the official list (src/lib/sat-dates-static.ts, kept
// import-free for the local seed) plus the table's, on the one Central clock.
import { testDateOpen } from "@/lib/dates/test-day";
import { STATIC_SAT_DATES } from "@/lib/sat-dates-static";

/** Two dates the official list once guessed from the first-Saturday pattern, which College Board then set
 *  a week apart. The table may still hold them until the migration that corrects it has run. */
const GUESSED_WRONG = ["2027-03-13", "2027-10-02"];

/** The SAT dates a student may pick at `now`: the table's, with every official date added and the two
 *  wrong guesses left out, in order. Only dates after today in Central (src/lib/dates/test-day.ts):
 *  the test day itself is not offered. */
export function upcomingSatDates(fromTable: readonly string[], now: Date | number): string[] {
  const all = new Set([
    ...fromTable.map((d) => d.slice(0, 10)),
    ...STATIC_SAT_DATES.map((d) => d.test_date),
  ]);
  return [...all].filter((d) => testDateOpen(d, now) && !GUESSED_WRONG.includes(d)).sort();
}
