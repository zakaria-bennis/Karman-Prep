// The one question on the free practice test page (/free-practice-test), answered before an account exists
// (founder, 2026-12-24: "one of our hard questions", with the new explanation). It is invented for this page:
// a question from the bank is never shown in public. It was solved and argued with by a second reader, and
// it passes the same checks as the bank's explanations (question.test.ts).
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import sample from "./question.json";

/** Not a bank question's id (those are UUIDs), so nothing about it is counted among the bank's. */
const ID = "free-test-question";
type Letter = "A" | "B" | "C" | "D";

export const FREE_QUESTION: StudentQuizQuestion = {
  id: ID,
  node_id: null,
  question_text: sample.text,
  question_type: "multiple_choice",
  answer_format: "multiple_choice",
  hint: null,
  image_url: null,
  image_alt: null,
  subject: "math",
  topic_cluster: sample.title,
  display_order: 0,
  passage_intro: null,
  passage: null,
  passage_a: null,
  passage_b: null,
  figure_chart_data: null,
  figure_geometry_data: null,
  answer_choices: sample.choices.map((choice_text, i) => ({
    id: `${ID}-${"ABCD"[i]}`,
    question_id: ID,
    letter: "ABCD"[i] as Letter,
    choice_text,
    choice_table_data: null,
  })),
  ...(sample.extra as Pick<
    StudentQuizQuestion,
    "difficulty" | "difficulty_level" | "figure_kind" | "figure_table_data"
  >),
};

export const FREE_ANSWER = sample.correct;
export const FREE_SECTION = sample.title;

export const reviewFree = (answer: string): StudentQuizReview => ({
  correct_answer: sample.correct,
  numeric_tolerance: null,
  explanation_text: "",
  explanation_per_choice: null,
  desmos_strategy: null,
  explanation_parts: sample.guide,
  isCorrect: answer === sample.correct,
  studentAnswer: answer,
});
