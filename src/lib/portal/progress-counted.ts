/*
 * The answers Progress counts as questions, time and pacing but that never move a skill: the answers of
 * time trials, the level check and the older full tests, a full-length exam's answered questions and the
 * daily challenge's answers. Pure: load.ts reads the rows.
 *
 * Before 2026-12-10 Progress took an exam's scored questions only (90 of 98 answered) and none of its
 * time, and read the challenge only as a day, so a student who finished a full exam saw 0m invested
 * and 0:00 pacing. Every answered exam question counts now, trial items too, and blanks never; nothing
 * here says which items were trial items (founder: say some, not which).
 */
import type { ProgressAnswer } from "./progress";
import { activeSeconds } from "@/lib/student/progress";
import { dayKey } from "@/lib/student/streak";

export type ExamResponseRow = {
  sitting_id: string;
  answer: string | null;
  is_correct: boolean | null;
  seconds: number | null;
};
export type ChallengeRow = {
  day: string;
  is_correct: boolean;
  answered_at: string | null;
  active_ms: number | null;
};

/** What a quiz answer needs to be counted. */
type QuizAnswerRow = {
  student_answer: string;
  is_correct: boolean;
  answered_at: string;
  response_time_seconds: number;
};

/** The answers of quizzes that never move a level (time trials, the level check, the older full tests).
 *  A question the clock ran out on is kept as a blank row: not an answer. */
export const quizAnswersCounted = (rows: readonly QuizAnswerRow[]): ProgressAnswer[] =>
  rows
    .filter((r) => r.student_answer.trim() !== "")
    .map((r) => ({
      at: r.answered_at,
      correct: r.is_correct,
      seconds: activeSeconds(r.response_time_seconds),
    }));

/** Each finished sitting's answered questions, dated when the sitting finished (the exam's day), with
 *  the seconds the exam timed on each. The module clock bounds those seconds, so they are not capped.
 *  `answered` names the sittings that gave any, so their scored counts are not added a second time. */
export function examAnswersCounted(
  responses: readonly ExamResponseRow[],
  sittings: readonly { id: string; completed_at: string }[]
): { counted: ProgressAnswer[]; answered: Set<string> } {
  const finished = new Map(sittings.map((s) => [s.id, s.completed_at]));
  const counted: ProgressAnswer[] = [];
  const answered = new Set<string>();
  for (const r of responses) {
    const at = finished.get(r.sitting_id);
    if (!at || !r.answer?.trim()) continue;
    answered.add(r.sitting_id);
    counted.push({ at, correct: r.is_correct === true, seconds: Math.max(0, r.seconds ?? 0) });
  }
  return { counted, answered };
}

/** Each challenge answer, dated when it was given. Its time is the page's own record, which also runs
 *  while a student sits on the question, so it is capped like any practice answer. An older row with
 *  no time counts as a question with none. A row with no moment falls back to noon UTC of its day. */
export function challengeCounted(rows: readonly ChallengeRow[]): ProgressAnswer[] {
  return rows.map((r) => ({
    at: r.answered_at ?? `${r.day}T12:00:00Z`,
    correct: r.is_correct,
    seconds: r.active_ms === null ? 0 : activeSeconds(r.active_ms / 1000),
  }));
}

/** The days with a challenge answered, where the student is (`zone`). The stored `day` is the challenge's own day, which
 *  was the UTC day until 2026-12-18 (it turned at 6 pm Central); Progress dates by when the answer
 *  was given, which is right for the old rows and the new. */
export const challengeDays = (rows: readonly ChallengeRow[], zone?: string): string[] => [
  ...new Set(rows.map((r) => (r.answered_at ? dayKey(r.answered_at, zone) : r.day))),
];
