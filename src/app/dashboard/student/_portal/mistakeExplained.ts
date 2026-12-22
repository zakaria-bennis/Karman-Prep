// A past question as the quiz's explanation reads it (components/learn/quiz-shell/Explanation.tsx), from
// what the Mistake Log keeps of it (mistakeLogData.ts).
import type { ExplanationQuestion } from "@/components/learn/quiz-shell/Explanation";
import type { StudentQuizReview } from "@/types/quiz";
import type { Asked } from "./mistakeLogData";

export function questionOf({ id, sample, found, picked, right }: Asked): {
  asked: ExplanationQuestion;
  review: StudentQuizReview;
} {
  const { above = {}, figure, more = {}, typed } = sample;
  return {
    asked: {
      id,
      subject: found.section === "Math" ? "math" : "reading",
      answer_format: typed ? "numeric_entry" : "multiple_choice",
      question_text: sample.prompt,
      passage: above.passage ?? null,
      passage_a: above.passage_a ?? null,
      passage_b: above.passage_b ?? null,
      passage_intro: above.passage_intro ?? null,
      figure_kind: figure?.figure_kind ?? null,
      figure_table_data: figure?.figure_table_data ?? null,
      figure_chart_data: figure?.figure_chart_data ?? null,
      figure_spec: figure?.figure_spec,
      answer_choices: sample.choices.map((choice_text, i) => ({ letter: "ABCD"[i], choice_text })),
    },
    review: {
      correct_answer: typed ? typed.correct : ("ABCD"[sample.answer] ?? ""),
      numeric_tolerance: null,
      explanation_text: sample.why || null,
      explanation_per_choice: more.explanation_per_choice ?? null,
      desmos_strategy: more.desmos_strategy ?? null,
      ...(sample.whyFigure != null ? { explanation_figure: sample.whyFigure } : {}),
      ...(more.explanation_parts != null ? { explanation_parts: more.explanation_parts } : {}),
      isCorrect: right,
      studentAnswer: typed ? typed.given : ("ABCD"[picked] ?? null),
    },
  };
}
