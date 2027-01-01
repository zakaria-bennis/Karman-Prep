/*
 * Server only. What a student's plan opens in the quiz flows. Every rule comes from
 * `src/lib/plans` (pools and the Free plan's 50 questions); this file only shapes its answers for
 * the assembler. Exam limits are src/lib/exams/plan-exams.ts.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import {
  challengeSubjectsOpen,
  type ChallengeSubject,
  difficultyRangeFor,
  getPlan,
  getUsage,
  questionsLeft,
  usesPracticeSet,
  type PlanAccess,
  type PlanUsage,
} from "@/lib/plans";
import { HARDEST_MESSAGE, PlanLimitError, usedQuestionsMessage } from "./plan-limit";

export { PlanLimitError } from "./plan-limit";

export type QuizAccess = {
  /** Highest difficulty the plan opens (6 for core plans, 7 with the mastery pool). */
  maxDifficulty: number;
  /** Questions left on a limited plan; null when there is no limit, or the usage was not read. */
  questionsLeft: number | null;
  /** All the questions a limited plan holds; null when there is no limit. */
  questionLimit: number | null;
  /** Core plans read only the fixed set Free reads of 5,000 (levels 1 to 6). */
  practiceSet: boolean;
  /** The moment a limited plan's questions count from, for a student whose school's time ended. */
  freeFrom?: string;
};

/** Pure: the quiz-flow view of a resolved plan and its usage (usage only matters with limits). A
 *  limited plan whose usage is not known says so with null, never a full 50: Today shows its counter
 *  only with a number (human audit 12). What answers a question always reads it (loadQuizAccess). */
export function quizAccessFor(
  plan: PlanAccess & { freeFrom?: string },
  usage?: PlanUsage
): QuizAccess {
  return {
    maxDifficulty: difficultyRangeFor(plan).maximumDifficulty,
    questionsLeft: usage ? questionsLeft(plan, usage) : null,
    questionLimit: plan.entitlements.questionLimit,
    practiceSet: usesPracticeSet(plan),
    ...(plan.freeFrom ? { freeFrom: plan.freeFrom } : {}),
  };
}

/** A limited plan (Free) needs usage; unlimited plans skip the count queries. */
export async function loadQuizAccess(clerkId: string): Promise<QuizAccess & { limited: boolean }> {
  // A plan that cannot be read is an error to try again, never Free: read as Free, a paying student
  // past 100 answers met the upgrade wall mid-quiz, and a run started then kept Free's limits for
  // the day (reliability sweep, 2026-12-09). A plan read that finds no plan is Free (getPlan).
  const plan = await getPlan(clerkId).catch((error: unknown) => {
    console.error("[quiz access] plan could not be read", error);
    throw new Error("Plan could not be read");
  });
  const limited = plan.entitlements.questionLimit !== null;
  const usage = limited ? await getUsage(clerkId, plan.freeFrom) : undefined;
  return { ...quizAccessFor(plan, usage), limited };
}

/**
 * The one check every answer-saving path runs before it saves a new answer (skill practice,
 * catalog practice, quiz runs, the Daily Challenge). Throws PlanLimitError once Free's 100
 * questions are used; unlimited plans pass without counting.
 */
export async function assertQuestionsLeft(clerkId: string): Promise<QuizAccess> {
  const access = await loadQuizAccess(clerkId);
  if (access.questionsLeft === 0)
    throw new PlanLimitError(usedQuestionsMessage(access.questionLimit));
  return access;
}

/** The same check again for a plan read a moment ago: only its count is read. */
export async function assertStillLeft(
  clerkId: string,
  { questionLimit, freeFrom }: Pick<QuizAccess, "questionLimit" | "freeFrom">
): Promise<void> {
  if (questionLimit === null) return;
  if ((await getUsage(clerkId, freeFrom)).questionsAnswered >= questionLimit)
    throw new PlanLimitError(usedQuestionsMessage(questionLimit));
}

/**
 * Call when a practice read for a core plan (Free) came back empty. When Pro's
 * wider pool has questions there (`proHas`, read only then), throws the Pro lock (HARDEST_MESSAGE), so
 * the student sees the upgrade sheet rather than an empty or broken set. Otherwise returns, and the
 * caller says there are not enough questions, as it would on any plan.
 */
export async function assertNotProOnly(
  access: Pick<QuizAccess, "practiceSet">,
  proHas: () => Promise<boolean>
): Promise<void> {
  if (access.practiceSet && (await proHas().catch(() => false)))
    throw new PlanLimitError(HARDEST_MESSAGE);
}

/**
 * Today's challenge subjects the student has not answered yet. The challenge is free on every plan
 * (founder, 2026-11-23). `day` is the challenge's own day key (src/lib/daily-challenge `challengeDayKey`).
 * Call this before saving a challenge answer: a subject not in the list was already answered.
 */
export async function challengeSubjectsLeft(
  clerkId: string,
  day: string
): Promise<ChallengeSubject[]> {
  const { data, error } = await (createAdminClient() as unknown as SupabaseClient)
    .from("daily_challenge_answers")
    .select("subject")
    .eq("day", day)
    .eq("student_id", clerkId)
    .limit(2);
  // an unreadable record opens nothing new rather than everything
  if (error) return [];
  return challengeSubjectsOpen(((data ?? []) as { subject: string }[]).map((r) => r.subject));
}
