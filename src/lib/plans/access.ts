// ============================================================
// Pure access rules: given a user's resolved plan (and, for the
// free plan, their usage), may they see this pool, this
// explanation, start a new question or a full-length test?
// No database access; safe in any server or client module.
// ============================================================

import { parseDifficulty } from "@/lib/question-bank/import-difficulty";
import { DIFFICULTY_ORDER, type QuizDifficultyLevel } from "@/types/quiz";
import {
  CORE_MAX_DIFFICULTY,
  MAX_DIFFICULTY,
  type ExplanationType,
  type PlanEntitlements,
  type QuestionPool,
} from "./catalog";

export const FEATURES = [
  "pool:core",
  "pool:mastery",
  "explanations:written",
  "explanations:video",
  "question:new",
  "tutor-admin",
] as const;
export type Feature = (typeof FEATURES)[number];

/** What a user has used up, for plans with a question limit (the free plan). See `getUsage`. */
export interface PlanUsage {
  /** Distinct questions the user has answered, ever. */
  questionsAnswered: number;
}

/** Anything carrying entitlements: a `ResolvedPlan` from `getPlan`, or a test double. */
export interface PlanAccess {
  entitlements: PlanEntitlements;
}

const underLimit = (limit: number | null, used: number | undefined): boolean =>
  limit === null || (used !== undefined && used < limit);

/**
 * Whether the plan opens a feature. `question:new` needs `usage` when the plan
 * has a limit; without it it answers false. Full-length exams are
 * src/lib/exams/plan-exams.ts.
 */
export function canAccess(plan: PlanAccess, feature: Feature, usage?: PlanUsage): boolean {
  const e = plan.entitlements;
  switch (feature) {
    case "pool:core":
      return true;
    case "pool:mastery":
      return e.pool === "mastery";
    case "explanations:written":
      return e.explanations.includes("written");
    case "explanations:video":
      return e.explanations.includes("video");
    case "question:new":
      return underLimit(e.questionLimit, usage?.questionsAnswered);
    case "tutor-admin":
      return e.tutorAdmin;
  }
}

/**
 * A question difficulty as stored (`quiz_questions.difficulty_level`, 1 to 7),
 * as a numeric string, or as a legacy label ("mastery" maps to 6). Null when
 * it is none of these.
 */
export function difficultyLevel(value: unknown): QuizDifficultyLevel | null {
  if (typeof value === "number" || (typeof value === "string" && /^\s*\d+\s*$/.test(value))) {
    const level = Number(value);
    return Number.isInteger(level) && level >= 1 && level <= MAX_DIFFICULTY
      ? (level as QuizDifficultyLevel)
      : null;
  }
  if (typeof value === "string" && (DIFFICULTY_ORDER as readonly string[]).includes(value.trim())) {
    return parseDifficulty(value).level;
  }
  return null;
}

/** Difficulty 1 to 6 is core, 7 mastery (founder, 2026-11-13 and 2026-11-29: level 7 is Pro's). An
 *  unreadable difficulty counts as mastery. */
export function poolFor(difficulty: unknown): QuestionPool {
  const level = difficultyLevel(difficulty);
  return level !== null && level <= CORE_MAX_DIFFICULTY ? "core" : "mastery";
}

/**
 * Whether the user may open a question of this difficulty. A core plan never opens level 7. A
 * question they have already answered stays open to review after the free limit is reached.
 */
export function canSeeQuestion(
  plan: PlanAccess,
  difficulty: unknown,
  usage?: PlanUsage,
  options: { alreadyAnswered?: boolean } = {}
): boolean {
  if (!canAccess(plan, poolFor(difficulty) === "core" ? "pool:core" : "pool:mastery")) return false;
  return options.alreadyAnswered === true || canAccess(plan, "question:new", usage);
}

/** Explanation types to show, in display order: ["written"] or ["written", "video"]. */
export function explanationTypes(plan: PlanAccess): ExplanationType[] {
  return [...plan.entitlements.explanations];
}

/**
 * The difficulty range to query for this plan, shaped like the input of
 * `fetchCatalogQuestionPool`: 1 to 6 for core, 1 to 7 for mastery. Filter on
 * `quiz_questions.difficulty_level` with it.
 */
export function difficultyRangeFor(plan: PlanAccess): {
  minimumDifficulty: 1;
  maximumDifficulty: number;
} {
  return {
    minimumDifficulty: 1,
    maximumDifficulty: plan.entitlements.pool === "mastery" ? MAX_DIFFICULTY : CORE_MAX_DIFFICULTY,
  };
}

/**
 * Whether the plan reads only the fixed set of 5,000 (quiz_questions.practice_plan,
 * levels 1 to 6, never an exam question; founder, 2026-11-13): every core plan, today only
 * Free. Pro and up, and Pro from a school or a tutor, read every practice question.
 */
export function usesPracticeSet(plan: PlanAccess): boolean {
  return plan.entitlements.pool === "core";
}

/**
 * The highest difficulty a practice read may serve. A core plan's read (`practiceSet`) never goes
 * above level 6, whatever a caller asked for: level 7 is Pro's (founder, 2026-11-29). The one shared
 * read, `fetchCatalogQuestionPool`, applies it, so no route can serve level 7 to a core plan.
 */
export function servedMaxDifficulty(requested: number, practiceSet: boolean): number {
  return practiceSet ? Math.min(requested, CORE_MAX_DIFFICULTY) : requested;
}

/** Questions left under the plan's limit; null when there is no limit. */
export function questionsLeft(plan: PlanAccess, usage: PlanUsage): number | null {
  const limit = plan.entitlements.questionLimit;
  return limit === null ? null : Math.max(0, limit - usage.questionsAnswered);
}

export const CHALLENGE_SUBJECTS = ["math", "reading"] as const;
export type ChallengeSubject = (typeof CHALLENGE_SUBJECTS)[number];

/**
 * Which of today's challenge subjects the student may still answer: the ones not yet answered today.
 * The challenge is free for everyone, on every plan (founder, 2026-11-23); a subject already answered
 * is never "open" again (its review stays visible to the student).
 */
export function challengeSubjectsOpen(answeredToday: readonly string[]): ChallengeSubject[] {
  const answered = new Set(answeredToday);
  return CHALLENGE_SUBJECTS.filter((s) => !answered.has(s));
}
