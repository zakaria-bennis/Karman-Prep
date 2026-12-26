/* A remix's answer as the review every other question has, so the quiz shows it the same way. */
import { explanationText } from "@/lib/explanations/to-text";
import type { StudentQuizReview } from "@/types/quiz";
import type { KeptRemix } from "./store";

export function remixReview(
  remix: Pick<KeptRemix, "question" | "answer" | "explanation">,
  studentAnswer: string,
  isCorrect: boolean
): StudentQuizReview {
  return {
    correct_answer: remix.answer,
    numeric_tolerance: null,
    explanation_text: explanationText(remix.explanation, remix.question, remix.answer),
    explanation_per_choice: null,
    desmos_strategy: null,
    explanation_parts: remix.explanation,
    isCorrect,
    studentAnswer,
  };
}
