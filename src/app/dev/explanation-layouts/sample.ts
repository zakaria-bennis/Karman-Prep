// How a made-up question on /dev/explanation-layouts is written down (samples-*.ts), and the quiz's own
// question and review made from it. Everything on that page is invented: nothing is from the bank.
import type { StructuredExplanationInput } from "@/lib/explanations/schema";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

export type LayoutSample = {
  /** The name on the page's switch. */
  title: string;
  subject: "math" | "reading";
  /** The question's skill (src/lib/skills/ids72.ts). */
  skill: string;
  text: string;
  /** Four choices, the right one named by `correct`; none for a typed answer. */
  choices: string[];
  correct: string;
  picked: string;
  /** The passage, table or figure. */
  extra?: Partial<StudentQuizQuestion>;
  /** The explanation as the bank writes it. */
  plain: string;
  /** The same explanation in parts, where the sample has one. */
  parts?: StructuredExplanationInput | { v: 2 };
  figure?: unknown;
  strategy?: string;
};

export const lines = (...all: string[]): string => all.join("\n");

export function sampleQuestion(key: string, s: LayoutSample): StudentQuizQuestion {
  return {
    id: `explained-${key}`,
    node_id: null,
    question_text: s.text,
    question_type: "multiple_choice",
    difficulty: "intermediate",
    difficulty_level: 4,
    answer_format: s.choices.length ? "multiple_choice" : "numeric_entry",
    hint: null,
    image_url: null,
    image_alt: null,
    subject: s.subject,
    topic_cluster: "Explanation layouts",
    display_order: 0,
    passage_intro: null,
    passage: null,
    passage_a: null,
    passage_b: null,
    figure_kind: null,
    figure_table_data: null,
    figure_chart_data: null,
    figure_geometry_data: null,
    answer_choices: s.choices.map((choice_text, i) => ({
      id: `explained-${key}-${"ABCD"[i]}`,
      question_id: `explained-${key}`,
      letter: "ABCD"[i] as "A" | "B" | "C" | "D",
      choice_text,
      choice_table_data: null,
    })),
    ...s.extra,
  };
}

export function sampleReview(
  s: LayoutSample,
  how: { parts: boolean; right: boolean }
): StudentQuizReview {
  return {
    correct_answer: s.correct,
    numeric_tolerance: null,
    explanation_text: s.plain,
    explanation_per_choice: null,
    desmos_strategy: s.strategy ?? null,
    ...(s.figure ? { explanation_figure: s.figure } : {}),
    ...(how.parts && s.parts ? { explanation_parts: s.parts } : {}),
    isCorrect: how.right,
    studentAnswer: how.right ? s.correct : s.picked,
  };
}
