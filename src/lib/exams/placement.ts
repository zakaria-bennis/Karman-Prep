/*
 * The placement exam (founder, 2026-11-28): one exam beside the twenty, built like them but from
 * questions rated 5, 6 and 7 (scripts/exams/build-forms.ts --placement). It is the first exam every
 * student takes: the Free plan's one exam, the test the plan-finder ends on, and the cohort's placement
 * exam. It is never held back by the week's count or by a class day (start-rule.ts).
 */

/** Its number in exam_forms. The table allows 1 to 99, and the twenty exams are 1 to 20. */
export const PLACEMENT_FORM = 99;

export const isPlacement = (form: number) => form === PLACEMENT_FORM;

/*
 * The number a person sees (founder, 2026-12-19: "change the numbers cosmetically so that it seems like
 * the exam difficulty and order match"). The twenty stored exams keep their questions and their `form`
 * in the database; what is shown is each exam's place when the twenty are ranked from easiest to
 * hardest, so Exam 1 is the easiest and Exam 20 the hardest. The rank is measured, not guessed: the
 * average of the 1 to 7 ratings of every question in the exam (scripts/exams/simulate-grading.ts over
 * the stored exams, 2026-12-19). As built, the odd forms average 3.52 to 3.58 and the even forms 3.97
 * to 4.03, so the steps inside each half are small. Rebuild the exams and this list is measured again.
 * `form` stays the name in code, in the database and in every server action; only names, the order
 * exams are taken in and the address of an exam's page use the shown number.
 */
const EASIEST_FIRST = [
  11, 15, 7, 3, 9, 13, 5, 17, 19, 1, 12, 4, 8, 20, 16, 10, 2, 6, 14, 18,
] as const;

/** The number shown for a stored exam. The placement exam, and a form outside the twenty, keep theirs. */
export function shownNumber(form: number): number {
  const at = (EASIEST_FIRST as readonly number[]).indexOf(form);
  return at < 0 ? form : at + 1;
}

/** The stored exam behind a shown number: the reverse of `shownNumber`. */
export function formOfShown(shown: number): number {
  return (EASIEST_FIRST as readonly number[])[shown - 1] ?? shown;
}

/** The address of an exam's own page. It carries the shown number, so it matches the page's name. */
export const examPath = (form: number) => `/learn/exam/${shownNumber(form)}`;

/** The same address for a student who asked for another exam while this one runs: its page says why they are
 *  here, once (ExamFlow.tsx takes `back` off the address again). */
export const ledBackPath = (form: number) => `${examPath(form)}?back=1`;

/** The exams in the order they are taken and listed: the placement exam, then Exam 1 to Exam 20. */
export function examOrder(forms: readonly number[]): number[] {
  return [...forms].sort(
    (a, b) => Number(!isPlacement(a)) - Number(!isPlacement(b)) || shownNumber(a) - shownNumber(b)
  );
}

/** The next exam to take: the first, in the order they are taken, that has not been finished. Null when
 *  every one has. */
export const nextExam = (finished: readonly number[]): number | null =>
  examOrder([PLACEMENT_FORM, ...EASIEST_FIRST]).find((form) => !finished.includes(form)) ?? null;

export type ExamLevel = "easy" | "medium" | "hard";
export const LEVEL_NAME: Record<ExamLevel, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

/** Easy, Medium or Hard, by the exam's place among the twenty (founder, 2026-12-19: the easier exams
 *  green, the harder red, and in between "the easiest of the hard exams and the hardest of the easy
 *  exams", in roughly equal shares): Exam 1 to 7, 8 to 13, 14 to 20. The placement exam shows none. */
export function examLevel(form: number): ExamLevel | null {
  if (isPlacement(form)) return null;
  const shown = shownNumber(form);
  return shown <= 7 ? "easy" : shown <= 13 ? "medium" : "hard";
}

/** "Placement exam", "Full-length exam 3", or "Exam 3" where there is little room. The number is the
 *  shown one. */
export function examName(form: number, short = false): string {
  if (isPlacement(form)) return "Placement exam";
  return short ? `Exam ${shownNumber(form)}` : `Full-length exam ${shownNumber(form)}`;
}

/** An exam's name where which one it is may not be known. A count of exams taken is not an exam's
 *  number: without the form (an exam from before the forms, or a plan that did not load) it is only
 *  "Full-length exam", or "Exam" where there is little room. */
export const maybeExamName = (form: number | null | undefined, short = false): string =>
  form == null ? (short ? "Exam" : "Full-length exam") : examName(form, short);
