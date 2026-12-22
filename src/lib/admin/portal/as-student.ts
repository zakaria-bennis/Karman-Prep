import "server-only";
/* A bank question as the student is shown it once answered, for the admin's pages to draw. Reading only. */
import { loadExamQuestions } from "@/lib/exams/questions";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

export interface Shown {
  question: StudentQuizQuestion;
  review: StudentQuizReview;
}

/** Null when it is gone or could not be read. */
export async function loadAsStudent(questionId: string): Promise<Shown | null> {
  const found = await loadExamQuestions([questionId], { gate: false }).catch(() => null);
  const s = found?.get(questionId)?.snapshot;
  if (!s) return null;
  return {
    question: s.student,
    review: {
      ...s.review,
      correct_answer: s.answer.correctAnswer,
      numeric_tolerance: s.answer.numericTolerance,
      isCorrect: true,
      studentAnswer: s.answer.correctAnswer,
    },
  };
}
