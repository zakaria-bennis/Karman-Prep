/*
 * The placement exam (founder, 2026-11-28): one exam beside the twenty, built like them but from
 * questions rated 5, 6 and 7 (scripts/exams/build-forms.ts --placement). It is the first exam every
 * student takes: the Free plan's one exam, the test the plan-finder ends on, and the cohort's placement
 * exam. It is never held back by the week's count or by a class day (start-rule.ts).
 */

/** Its number in exam_forms. The table allows 1 to 99, and the twenty exams are 1 to 20. */
export const PLACEMENT_FORM = 99;

export const isPlacement = (form: number) => form === PLACEMENT_FORM;

/** The exams in the order they are taken and listed: the placement exam, then 1 to 20. */
export function examOrder(forms: readonly number[]): number[] {
  return [...forms].sort((a, b) => Number(!isPlacement(a)) - Number(!isPlacement(b)) || a - b);
}

/** Standard or Hard, as the twenty are built (build-twenty.ts: odd Standard, even Hard). The
 *  placement exam shows neither. */
export function examLevel(form: number): "standard" | "hard" | null {
  if (isPlacement(form)) return null;
  return form % 2 === 1 ? "standard" : "hard";
}

/** "Placement exam", "Full-length exam 3", or "Exam 3" where there is little room. */
export function examName(form: number, short = false): string {
  if (isPlacement(form)) return "Placement exam";
  return short ? `Exam ${form}` : `Full-length exam ${form}`;
}

/** The name of an exam taken on a day in Progress. A count of exams taken is not an exam's number:
 *  without the form (an exam from before the forms) it is only "Full-length exam". */
export const takenExamName = (form: number | undefined): string =>
  form === undefined ? "Full-length exam" : examName(form);
