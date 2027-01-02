// ============================================================
// Shared shape + constructor for the Inspector edit form.
// Lives outside the EditForm component so the parent
// InspectorDetailClient + the save-handler patch builder can
// both reference the field names without an import cycle.
// ============================================================

import type { QuizQuestionWithChoices } from "@/types/quiz";

/** Initial form state derived from a question + its choices.
 *
 *  explanation_per_choice lives on quiz_questions as a JSONB column
 *  shaped `{ A?: string; B?: string; C?: string; D?: string }`. We
 *  flatten it onto explanation_a/b/c/d strings for the form, and the
 *  save handler re-builds the JSONB on the way out. */
export function makeInitialForm(question: QuizQuestionWithChoices) {
  const byLetter = new Map(question.answer_choices.map((c) => [c.letter, c.choice_text]));
  const tableByLetter = new Map(
    question.answer_choices.map((c) => [c.letter, c.choice_table_data ?? null])
  );
  const epc = (question.explanation_per_choice as Record<string, string> | null | undefined) ?? {};
  return {
    question_text: question.question_text ?? "",
    hint: question.hint ?? "",
    explanation_text: question.explanation_text ?? "",
    desmos_strategy: question.desmos_strategy ?? "",
    image_alt: question.image_alt ?? "",
    passage_intro: question.passage_intro ?? "",
    passage: question.passage ?? "",
    passage_a: question.passage_a ?? "",
    passage_b: question.passage_b ?? "",
    numeric_tolerance: question.numeric_tolerance != null ? String(question.numeric_tolerance) : "",
    correct_answer: question.correct_answer ?? "",
    choice_a: byLetter.get("A") ?? "",
    choice_b: byLetter.get("B") ?? "",
    choice_c: byLetter.get("C") ?? "",
    choice_d: byLetter.get("D") ?? "",
    choice_table_a: tableByLetter.get("A") ?? null,
    choice_table_b: tableByLetter.get("B") ?? null,
    choice_table_c: tableByLetter.get("C") ?? null,
    choice_table_d: tableByLetter.get("D") ?? null,
    concept_slug: question.concept_slug ?? "",
    explanation_a: epc.A ?? "",
    explanation_b: epc.B ?? "",
    explanation_c: epc.C ?? "",
    explanation_d: epc.D ?? "",
  };
}

export type EditFormShape = ReturnType<typeof makeInitialForm>;

const TEXTS = [
  "question_text",
  "hint",
  "explanation_text",
  "desmos_strategy",
  "image_alt",
  "passage_intro",
  "passage",
  "passage_a",
  "passage_b",
  "correct_answer",
  "concept_slug",
] as const;
const LETTERS = [
  ["A", "a"],
  ["B", "b"],
  ["C", "c"],
  ["D", "d"],
] as const;

/** Only what he changed since the form opened, so nothing he did not touch is written, and beside it what each of
 *  those fields held when it opened. */
export function changesOf(form: EditFormShape, opened: EditFormShape, isMc: boolean) {
  const edit: Record<string, unknown> = {};
  const was: Record<string, unknown> = {};
  let changes = 0;
  const change = (field: string, next: unknown, before: unknown, letter?: string) => {
    if (JSON.stringify(next) === JSON.stringify(before)) return;
    changes++;
    if (!letter) {
      edit[field] = next;
      was[field] = before;
      return;
    }
    edit[field] = { ...(edit[field] as object | undefined), [letter]: next };
    was[field] = { ...(was[field] as object | undefined), [letter]: before };
  };
  for (const field of TEXTS) change(field, form[field], opened[field]);
  if (isMc) {
    for (const [letter, l] of LETTERS) {
      change("choices", form[`choice_${l}`], opened[`choice_${l}`], letter);
      change("choice_tables", form[`choice_table_${l}`], opened[`choice_table_${l}`], letter);
    }
    // one column holds all four, so they are saved together (the action leaves out the empty ones)
    const why = (f: EditFormShape) =>
      Object.fromEntries(LETTERS.map(([letter, l]) => [letter, f[`explanation_${l}`]]));
    change("explanations_per_choice", why(form), why(opened));
  }
  const number = (v: string) => (v.trim() === "" ? null : Number.parseFloat(v));
  if (form.numeric_tolerance !== opened.numeric_tolerance)
    change("numeric_tolerance", number(form.numeric_tolerance), number(opened.numeric_tolerance));
  return { edit, was, changes };
}
