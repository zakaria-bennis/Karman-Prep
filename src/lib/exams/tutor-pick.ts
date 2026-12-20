/*
 * The exam a tutor chose for a student (founder, 2026-12-19: a tutor assigns exams to a whole class or
 * to one student, and may pick any of the twenty, not only the next in line). The choice is a row of
 * tutor_homework with kind 'full_length_test' and `exam_form` set. While one is open, that exam is the
 * student's next, ahead of the usual order; the week's count, the class-day rule and the plan's limit
 * still hold (start-rule.ts, plan-exams.ts). The row is marked completed when the exam is finished.
 * Pure: no database here.
 */
import { isPlacement } from "./placement";

export type PickRow = { exam_form: number | null; created_at: string };

/** The exam the tutor chose: the newest open choice of an exam that exists and was not started. */
export function tutorPick(
  open: readonly PickRow[],
  forms: readonly number[],
  started: readonly number[]
): number | null {
  const pick = [...open]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .find(
      (row) =>
        row.exam_form !== null &&
        !isPlacement(row.exam_form) &&
        forms.includes(row.exam_form) &&
        !started.includes(row.exam_form)
    );
  return pick?.exam_form ?? null;
}

/** The student's next exam: the placement exam first, then the tutor's choice, then the usual order. */
export function nextExam(
  ordered: readonly number[],
  started: readonly number[],
  pick: number | null
): number | null {
  const inOrder = ordered.find((form) => !started.includes(form)) ?? null;
  if (inOrder !== null && isPlacement(inOrder)) return inOrder;
  return pick ?? inOrder;
}

/** Why a tutor cannot assign this exam to this student, or null when they can. */
export function cannotAssign(input: {
  form: number;
  forms: readonly number[];
  started: readonly number[];
  onPlan: ReadonlySet<number>;
}): "missing" | "taken" | "plan" | null {
  if (isPlacement(input.form) || !input.forms.includes(input.form)) return "missing";
  if (input.started.includes(input.form)) return "taken";
  if (!input.onPlan.has(input.form)) return "plan";
  return null;
}
