/*
 * How long each piece of work takes, worked out from what it holds and not from the hours a student gave
 * (founder, 2026-12-22: "make sure that the time is actually accurate and would have actually been needed
 * for the task"). Everything that says a time reads it here: the plan after the level check, the portal's
 * emails and the parent's portal. Pure.
 *   A question takes the SAT's own time: 95 seconds in Math, 71 in Reading and Writing, 83 when mixed.
 *   Outside a time trial or an exam, reading the explanation of what was missed adds about 10 more.
 *   A lesson holds 6 to 18 short steps: 4 to 8 minutes with every step right the first time, measured over
 *   the list, and about half as long again for a student who is still learning it.
 * Each is rounded to five minutes: a student is told about how long, never to the minute.
 */
import { TRIAL_QUESTIONS } from "@/lib/student/time-trial";
import { skill72, type Section72 } from "@/lib/skills/ids72";
import type { PlanTask } from "./engine";

const PACE: Record<Section72, number> = { Math: 95, "Reading and Writing": 71 };
const MIXED = 83;
const EXPLANATIONS = 10;

/** Questions in each kind of work (play-runs.ts holds the same sizes; minutes.test.ts checks them). */
export const QUESTIONS = { set: 8, review: 10, daily: 10, challenge: 2 } as const;

/** The most new tasks a day, beside the Daily 10 and the Challenge. */
export const MOST_NEW = 3;

const five = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);
const forQuestions = (n: number, seconds: number) => five((n * seconds) / 60);

/** `n` questions outside the clock, of one section or mixed. */
export const questionMinutes = (n: number, section?: Section72) =>
  forQuestions(n, (section ? PACE[section] : MIXED) + EXPLANATIONS);

export const LESSON_MINUTES = 10;
export const CARDS_MINUTES = 5;
/** A review of `n` mistakes. */
export const reviewMinutes = (n: number) => questionMinutes(n);
export const REVIEW_MINUTES = reviewMinutes(QUESTIONS.review);
export const DAILY_MINUTES = forQuestions(QUESTIONS.daily, MIXED + EXPLANATIONS);
export const CHALLENGE_MINUTES = forQuestions(QUESTIONS.challenge, MIXED + EXPLANATIONS);
/** Two hours and 14 minutes of questions and the ten-minute break. */
export const EXAM_MINUTES = 145;

const sectionOf = (id: string): Section72 => skill72(id)?.section ?? "Math";

export const setMinutes = (skillId: string) => questionMinutes(QUESTIONS.set, sectionOf(skillId));

/** One of the plan's tasks. */
export function taskMinutes(t: Pick<PlanTask, "type" | "skillId" | "skills">): number {
  if (t.type === "lesson") return LESSON_MINUTES;
  if (t.type === "cards") return CARDS_MINUTES;
  if (t.type === "review") return REVIEW_MINUTES;
  if (t.type === "set") return setMinutes(t.skillId);
  const n = Math.min(TRIAL_QUESTIONS.skills.length, Math.max(1, t.skills?.length ?? 1));
  return forQuestions(TRIAL_QUESTIONS.skills[n - 1], PACE[sectionOf(t.skillId)]);
}
