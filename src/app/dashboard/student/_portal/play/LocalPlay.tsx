"use client";
// Questions graded on this screen, not on a run the server keeps: a strategy quiz (the compass, at
// most five questions from the skill's lesson, src/lib/lessons) and the design page's made-up set
// (no student signed in). Same quiz screen as everything else; when the last one is done the player
// carries it into the ending.
import { useEffect, useMemo, useRef, useState } from "react";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { loadLocal, saveLocal } from "./resume";
import { signOf, type Left } from "@/lib/student/strategy-left";
import { clearWorkspaces } from "@/lib/quiz/workspace";
import { dropLeft, keepLeft } from "./strategyLeft";
import { usePlayViewer } from "./playViewer";
import { useReadyEnd } from "./useReadyEnd";

/** One made-up or lesson question: its words, four choices, the right one, why. */
export type LocalQuestion = {
  text: string;
  passage?: string;
  choices: string[];
  right: number;
  why: string;
  subject?: "math" | "reading" | "reading_writing";
};

const LETTERS = "ABCD";

function toQuestion(m: LocalQuestion, i: number, key: string, topic: string): StudentQuizQuestion {
  const id = `${key}-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
  const subject = m.subject === "math" ? "math" : "reading_writing";
  return {
    id,
    node_id: "local",
    question_text: m.text,
    question_type: "multiple_choice",
    difficulty: "medium",
    difficulty_level: 3,
    answer_format: "multiple_choice",
    hint: null,
    image_url: null,
    image_alt: null,
    subject,
    topic_cluster: topic,
    display_order: i + 1,
    passage_intro: null,
    passage: m.passage ?? null,
    passage_a: null,
    passage_b: null,
    figure_kind: null,
    figure_table_data: null,
    figure_chart_data: null,
    figure_geometry_data: null,
    figure_svg: null,
    figure_spec: null,
    answer_choices: m.choices.slice(0, 4).map((text, n) => ({
      id: `${id}-${n}`,
      question_id: id,
      letter: LETTERS[n],
      choice_text: text,
      choice_table_data: null,
      choice_figure_spec: null,
    })),
  } as unknown as StudentQuizQuestion;
}

/** How a local question was answered, as its review. */
function graded(m: LocalQuestion, answer: string): StudentQuizReview {
  return {
    correct_answer: LETTERS[m.right],
    numeric_tolerance: null,
    explanation_text: m.why,
    explanation_per_choice: null,
    desmos_strategy: null,
    isCorrect: answer === LETTERS[m.right],
    studentAnswer: answer,
  } as unknown as StudentQuizReview;
}

export function LocalPlay({
  questions: made,
  section,
  topic,
  seed,
  playKey,
  leftAs,
  left,
  onFinished,
  onProgress,
  onExit,
}: {
  questions: LocalQuestion[];
  section: string;
  topic: string;
  seed?: string;
  /** Kept for this tab (a strategy quiz, play/resume.ts): its answers and place survive a reload.
   *  Without one (a made-up play) nothing is kept. */
  playKey?: string;
  /** A strategy quiz's skill: left halfway, it is kept with the account until it is finished (strategyLeft.ts). */
  leftAs?: string;
  /** Where it was left. */
  left?: Left | null;
  /** Which were right, and the letter chosen for each (null when skipped), first to last. */
  onFinished(right: boolean[], answers: (string | null)[]): void;
  /** How many of its questions are answered. */
  onProgress?(answered: number, total: number): void;
  onExit(): void;
}) {
  // a fresh key a play (a uuid's first block), so nothing saved from an earlier one comes back;
  // a kept play brings its own, and with it the answers and place from before a reload
  const [key] = useState(() => playKey ?? Math.random().toString(16).slice(2, 10).padEnd(8, "0"));
  const questions = useMemo(
    () => made.map((m, i) => toQuestion(m, i, key, topic)),
    [made, key, topic]
  );
  const [kept] = useState(() => {
    const here = playKey ? loadLocal(playKey) : { answers: {} as Record<string, string>, index: 0 };
    if (!left || Object.keys(here.answers).length) return here;
    const answers: Record<string, string> = {};
    left.answers.forEach((a, i) => a && (answers[questions[i].id] = a));
    return { answers, index: left.index };
  });
  // one left halfway goes on with its clock too, which started again at zero beside answers that were kept
  // (each student's own, on a shared computer)
  const viewer = usePlayViewer();
  const attemptKey = leftAs
    ? `strategy-${leftAs}-${signOf(made)}${viewer ? `-${viewer}` : ""}`
    : `local-${key}`;
  const [index, setIndex] = useState(() => Math.min(kept.index, Math.max(0, made.length - 1)));
  const [reviews, setReviews] = useState<Record<string, StudentQuizReview>>(() => {
    const out: Record<string, StudentQuizReview> = {};
    questions.forEach((q, i) => {
      const answer = kept.answers[q.id];
      if (answer && made[i]) out[q.id] = graded(made[i], answer);
    });
    return out;
  });
  useEffect(() => {
    if (!playKey) return;
    const answers: Record<string, string> = {};
    for (const [id, r] of Object.entries(reviews)) answers[id] = r.studentAnswer as string;
    saveLocal(playKey, { answers, index });
    if (leftAs)
      keepLeft(leftAs, made, { answers: questions.map((q) => answers[q.id] ?? null), index });
  }, [playKey, leftAs, made, questions, reviews, index]);
  const answered = Object.keys(reviews).length;
  useReadyEnd(made.length - answered <= 1);
  const tell = useRef(onProgress);
  useEffect(() => {
    tell.current = onProgress;
  });
  useEffect(() => tell.current?.(answered, made.length), [answered, made.length]);
  return (
    <QuizShell
      mode={modeFor("skill", { hasTutor: false })}
      questions={questions}
      total={questions.length}
      attemptKey={attemptKey}
      index={index}
      section={section}
      topic={topic}
      reviews={reviews}
      hasCalculator={questions[index]?.subject === "math"}
      shuffleSeed={seed}
      onNavigate={setIndex}
      onExit={onExit}
      onSubmit={(id, answer) => {
        const i = questions.findIndex((q) => q.id === id);
        const m = made[i];
        if (!m) return;
        setReviews((r) => ({ ...r, [id]: graded(m, answer) }));
      }}
      onFinish={() => {
        if (leftAs) {
          dropLeft(leftAs, made);
          clearWorkspaces(attemptKey);
        }
        onFinished(
          questions.map((q) => reviews[q.id]?.isCorrect === true),
          questions.map((q) => (reviews[q.id]?.studentAnswer as string | undefined) ?? null)
        );
      }}
    />
  );
}
