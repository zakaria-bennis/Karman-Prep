"use client";
// A finished activity's questions, looked over from its ending: each as it was answered, with its explanation and
// nothing to answer. The Challenge's Review opens on the first one; a row of a mistake set's ending opens its own
// (founder, 2026-12-28: right or wrong, and why, only once the whole set is finished).
import { useState } from "react";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import type { RunView } from "@/lib/assembler/run-types";
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

export type Graded = {
  questions: StudentQuizQuestion[];
  reviews: Record<string, StudentQuizReview>;
  seed: string;
  /** What it was, at the top of the quiz. */
  section: string;
  /** Names this look among the browser's kept places. */
  id: string;
};

/** A finished review of mistakes, its questions in the order its ending lists them. */
export function gradedRun(view: RunView, seed: string): Graded | null {
  const play = view.result?.play;
  if (play?.mode !== "review") return null;
  const asked = new Map(view.sections.flatMap((s) => s.questions).map((q) => [q.id, q]));
  const questions = play.answers.flatMap((a) => asked.get(a.questionId) ?? []);
  // one that cannot be shown would put every row after it on the wrong question
  if (questions.length !== play.answers.length) return null;
  return { questions, reviews: view.reviews, seed, section: view.title, id: view.id };
}

export function LookBack({
  questions,
  reviews,
  seed,
  section,
  id,
  at = 0,
  noWorld,
  onDone,
}: Graded & {
  /** The question it opens on. */
  at?: number;
  noWorld?: boolean;
  onDone(): void;
}) {
  const [index, setIndex] = useState(at);
  return (
    <QuizShell
      mode={modeFor("skill", { hasTutor: false })}
      questions={questions}
      total={questions.length}
      attemptKey={`look-${id}`}
      index={index}
      section={section}
      reviews={reviews}
      hasCalculator={false}
      shuffleSeed={seed}
      noWorld={noWorld}
      onNavigate={setIndex}
      onExit={onDone}
      onFinish={onDone}
    />
  );
}
