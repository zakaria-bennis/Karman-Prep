/*
 * The one door to an explanation: a question and its review (both as the screen shows them, letters and
 * all) in, the view ./guide.ts reads. An explanation in parts is taken as it says; the bank's plain
 * text is read; null means neither could be, and the plain text is shown whole, as it always was.
 */
import type { StudentQuizReview } from "@/types/quiz";
import { calculatorStops, placed, viewFromText, type ExplainedQuestion } from "./from-text";
import type { StructuredExplanation } from "./schema";
import { capital, readParts, type ExplanationView } from "./view";

type Reviewed = Pick<
  StudentQuizReview,
  | "correct_answer"
  | "explanation_text"
  | "explanation_per_choice"
  | "desmos_strategy"
  | "explanation_parts"
>;

export function viewFromParts(
  q: ExplainedQuestion,
  e: StructuredExplanation,
  correct: string,
  strategy?: string | null
): ExplanationView {
  const right = q.answer_choices.find((c) => c.letter === correct)?.choice_text;
  const at = (step: number | null | undefined) => (step ? step - 1 : null);
  const words = placed(
    (e.marks ?? []).map((m) => ({ quote: m.quote, stop: at(m.step) })),
    q,
    right
  );
  const values = (e.data ?? []).map((d) => ({
    row: d.row,
    column: d.column ?? null,
    value: d.value,
    stop: at(d.step),
  }));
  const slips: Partial<Record<string, string>> = {};
  for (const [letter, why] of Object.entries(e.wrong ?? {}))
    if (why && letter !== correct) slips[letter] = capital(why);
  return {
    say: e.short,
    stops: [
      ...e.steps.map((s, i) => {
        const name = /[.:!?]$/.test(s.title) ? s.title : `${s.title}.`;
        return {
          n: i + 1,
          label: null,
          text: `${name} ${s.text}`,
          lead: name.length,
          math: s.math ? [s.math] : [],
          bullets: [],
        };
      }),
      ...(e.tip
        ? [{ n: null, label: "Tip", text: capital(e.tip), lead: 0, math: [], bullets: [] }]
        : []),
    ],
    slips,
    words,
    values,
    missed: Object.fromEntries((e.missed ?? []).map((m) => [m.answer, capital(m.text)])),
    stages: (e.stages ?? []).map((s) => ({ stop: s.step - 1, figure: s.figure })),
    calculator: q.subject === "math" ? (e.calculator ?? []) : [],
    calculatorStops: e.calculator?.length ? [] : calculatorStops(strategy),
  };
}

export function explanationView(q: ExplainedQuestion, review: Reviewed): ExplanationView | null {
  const parts = readParts(review.explanation_parts);
  if (parts)
    return viewFromParts(
      q,
      parts,
      review.correct_answer,
      q.subject === "math" ? review.desmos_strategy : null
    );
  try {
    return viewFromText(q, {
      ...review,
      desmos_strategy: q.subject === "math" ? review.desmos_strategy : null,
    });
  } catch (error) {
    // an odd text must never cost a student the explanation itself
    console.error("[explanations] could not lay one out:", error);
    return null;
  }
}
