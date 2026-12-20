/*
 * Which full-length exams a plan opens (founder, 2026-11-29: "make 5 exams for practice, 20 exams for
 * pro"). The placement exam is outside the count and open on every plan. The numbered exams are taken
 * in order of the number shown (placement.ts), so a plan with a limit of N opens the first N of them
 * (Practice: Exam 1 to Exam 5). The limit is
 * the plan's `fullLengthTestLimit` (src/lib/plans/catalog.ts, from offer.ts). Only a new sitting is
 * checked: an exam already started can always be finished and reviewed, whatever the plan is now.
 * Pure, safe anywhere.
 */
import { isPlacement, shownNumber } from "./placement";

/** The exams the plan opens, out of every exam that exists. `limit` null opens them all. */
export function examsOnPlan(forms: readonly number[], limit: number | null): Set<number> {
  const numbered = forms
    .filter((form) => !isPlacement(form))
    .sort((a, b) => shownNumber(a) - shownNumber(b));
  return new Set([
    ...forms.filter(isPlacement),
    ...(limit === null ? numbered : numbered.slice(0, Math.max(0, limit))),
  ]);
}
