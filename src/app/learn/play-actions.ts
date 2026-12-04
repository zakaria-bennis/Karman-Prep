"use server";
// The portal's activities (overnight build, 2026-11-22, Quiz modes): start a skill set, endless run,
// review or time trial; the Daily 10's mix; the two challenge questions; a strategy quiz's coins; a
// Second chance; and the admin-only "Generated" mark. Answers to runs go through the existing
// actionAnswerRunQuestion and actionResumeRun (quiz-run-actions.ts). Every input is checked with Zod.
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { PlanLimitError, challengeSubjectsLeft } from "@/lib/assembler/plan-gate";
import { PaceError, assertStartPace } from "@/lib/assembler/pace-guard";
import { openDailyTenRun, serveNext } from "@/lib/assembler/runs";
import type { RunView } from "@/lib/assembler/run-types";
import { loadDailySlot, reviewDailyAnswer } from "@/lib/daily-challenge/server";
import { saverOffer, spendStreakSaver, type SaverOffer } from "@/lib/play/server/saver";
import { utcDayKey } from "@/lib/daily-challenge/selection";
import {
  challengeAnswersOf,
  challengeCrowd,
  recordChallengeAnswer,
} from "@/lib/daily-ten/challenge";
import type { Crowd } from "@/lib/daily-challenge/crowd";
import { coinsFor } from "@/lib/coins/earn";
import { challengeDaysOf, multiplierOn } from "@/lib/coins/multiplier";
import { challengeCoinKey, strategyCoinKey } from "@/lib/coins/award-keys";
import { isSkill72Id, skill72 } from "@/lib/skills/ids72";
import { streaks } from "@/lib/student/streak";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import {
  bankCoins,
  challengeDays,
  challengeAnswerRows,
  coinBalance,
  currentMultiplier,
  savedDays,
  strategyDaysBanked,
} from "@/lib/play/server/coins";
import { STRATEGY_QUIZ_MAX, strategyQuizFor } from "@/lib/lessons";
import { loadLevels72 } from "@/lib/play/server/levels72";
import {
  endlessBest,
  startEndless,
  startReview,
  startSkillSet,
  spendSecondChance,
} from "@/lib/play/server/play-runs";
import { skills72Of } from "@/lib/play/server/pool72";
import { startTrial, trialStanding } from "@/lib/play/server/trials";
import type { Level72, PlayScope } from "@/lib/play/types";
import { sourceInRun } from "@/lib/assembler/variant-source";
import { timedStart, timedStep } from "@/lib/perf/start-timing";

export type PlayActionResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; limit?: boolean };

async function studentId(): Promise<string> {
  const { userId } = await safeAuth();
  if (!userId || !["student", "admin"].includes((await fetchUserRole(userId)) ?? ""))
    throw new Error("Student access required");
  return userId;
}

/** `studentId`, for a start: the pace check (pace-guard.ts) is read beside the role, not after it
 *  (speed pass, 2026-12-03). A caller who is not a student is refused as such either way. */
async function startingStudentId(): Promise<string> {
  const { userId } = await timedStep("auth", () => safeAuth());
  if (!userId) throw new Error("Student access required");
  const [role, pace] = await Promise.allSettled([fetchUserRole(userId), assertStartPace(userId)]);
  if (role.status === "rejected") throw role.reason;
  if (!["student", "admin"].includes(role.value ?? "")) throw new Error("Student access required");
  if (pace.status === "rejected") throw pace.reason;
  return userId;
}

/** Never show database or stack details to a student. */
const SAY: Record<string, string> = {
  "Student access required": "Sign in with a student account to practice.",
  "No distinct approved questions are available":
    "Not enough questions here yet. Try another skill.",
  "Nothing to review": "No mistakes to review here yet.",
  "No second chances left": "No Second chances left. Buy one on Rewards.",
  "No second chance here": "A Second chance can't be used here.",
  "There is no missed day to save.": "No missed day to save.",
  "Your streak saver was not used. Try again.": "Your streak saver was not used. Try again.",
  "You have no streak savers left.": "No Streak savers left.",
  "You already answered this one today.": "You already answered this one today.",
  "Your challenge answer was not saved. Try again.":
    "Your challenge answer was not saved. Try again.",
  "Question is not next in this session":
    "This question was already answered in another tab. Reload to continue.",
};

async function wrap<T>(work: () => Promise<T>): Promise<PlayActionResult<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof PlanLimitError) return { ok: false, error: error.message, limit: true };
    if (error instanceof PaceError)
      return { ok: false, error: "That was very fast. Take a minute, then carry on." };
    const message = error instanceof Error ? error.message : "";
    console.error("[play]", message);
    return {
      ok: false,
      error: SAY[message] ?? "We could not finish that. Your saved answers are safe. Try again.",
    };
  }
}

const skillId = z.string().refine(isSkill72Id, "Unknown skill");
const scopeSchema: z.ZodType<PlayScope> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("skill"), skillId }),
  z.object({ kind: z.literal("domain"), domain: z.string().min(2).max(80) }),
  z.object({ kind: z.literal("section"), section: z.enum(["Reading and Writing", "Math"]) }),
]);

/** A short value fixed per student that orders their answer choices (the same order every time). */
function seedOf(clerkId: string): string {
  return createHash("sha256").update(`karman-shuffle:${clerkId}`).digest("hex").slice(0, 16);
}

export type Started = { view: RunView; seed: string };

export async function actionStartSkillSet(input: { skillId: string }) {
  return wrap(() =>
    timedStart("set", async (): Promise<Started> => {
      const id = await startingStudentId();
      const parsed = z.object({ skillId }).strict().parse(input);
      return { view: await startSkillSet(id, parsed.skillId, serveNext), seed: seedOf(id) };
    })
  );
}

export async function actionStartEndless(input: { scope: PlayScope }) {
  return wrap(() =>
    timedStart(`endless:${input?.scope?.kind ?? "?"}`, async (): Promise<Started> => {
      const id = await startingStudentId();
      const { scope } = z.object({ scope: scopeSchema }).strict().parse(input);
      return { view: await startEndless(id, scope, serveNext), seed: seedOf(id) };
    })
  );
}

export async function actionStartReview(input: { skillId?: string; questionIds?: string[] }) {
  return wrap(() =>
    timedStart("review", async (): Promise<Started> => {
      const id = await studentId();
      const parsed = z
        .object({
          skillId: skillId.optional(),
          questionIds: z.array(z.string().uuid()).max(50).optional(),
        })
        .strict()
        .parse(input);
      return { view: await startReview(id, parsed), seed: seedOf(id) };
    })
  );
}

/** The best endless run on a scope, and when it was set. */
export async function actionEndlessBest(input: { scope: PlayScope }) {
  return wrap(async () => {
    const id = await studentId();
    const { scope } = z.object({ scope: scopeSchema }).strict().parse(input);
    return endlessBest(id, scope);
  });
}

export async function actionTrialStanding(input: { scope: PlayScope }) {
  return wrap(async () => {
    const id = await studentId();
    const { scope } = z.object({ scope: scopeSchema }).strict().parse(input);
    return trialStanding(id, scope);
  });
}

export async function actionStartTrial(input: { scope: PlayScope }) {
  return wrap(() =>
    timedStart(`trial:${input?.scope?.kind ?? "?"}`, async (): Promise<Started> => {
      const id = await startingStudentId();
      const { scope } = z.object({ scope: scopeSchema }).strict().parse(input);
      return { view: await startTrial(id, scope), seed: seedOf(id) };
    })
  );
}

export async function actionUseSecondChance(input: { runId: string; questionId: string }) {
  return wrap(async () => {
    const id = await studentId();
    const parsed = z
      .object({ runId: z.string().uuid(), questionId: z.string().uuid() })
      .strict()
      .parse(input);
    return spendSecondChance(id, parsed.runId, parsed.questionId);
  });
}

/** The Second chances a student holds (bought on Rewards). */
export async function actionSecondChances() {
  return wrap(async () => {
    const id = await studentId();
    const { data } = await (createAdminClient() as unknown as SupabaseClient)
      .from("portal_rewards")
      .select("passes")
      .eq("student_id", id)
      .maybeSingle();
    const passes = (data as { passes?: Record<string, number> } | null)?.passes ?? {};
    return passes["Second chance"] ?? 0;
  });
}

export type DailyPick = {
  skill: string;
  skillId: string;
  level: Level72;
  section: "rw" | "math";
  /** A spaced review of a skill that was due. */
  review?: boolean;
};

/** Today's Daily 10 (opened, the same ten all day) and the skills its ten come from. */
export async function actionDailyMix(input: { timeZone?: string }) {
  return wrap(() =>
    timedStart("daily10", async () => {
      const id = await studentId();
      const zone = z
        .object({ timeZone: z.string().max(64).optional() })
        .strict()
        .parse(input);
      // the student's levels are read beside the run, and the run is not read a second time
      // (speed pass, 2026-12-03)
      const levelsRead = loadLevels72(id);
      levelsRead.catch(() => undefined);
      const { view, run } = await openDailyTenRun(id, zone.timeZone ?? "");
      const ids = run.form.sections[0]?.questionIds ?? [];
      const catalog = new Map(
        (run.snapshots ?? []).map((s) => [s.binding.questionId, s.binding.catalogSkillId])
      );
      const [filed, { levels }] = await Promise.all([
        // a variant shows under its real question's skill, which the run kept (variant-source.ts)
        skills72Of(
          ids.map((q) => ({
            questionId: q,
            catalogSkillId: catalog.get(q) ?? "",
            sourceId: sourceInRun(run.form, q),
          }))
        ),
        levelsRead,
      ]);
      const play = run.form.play;
      const picks: DailyPick[] = ids.flatMap((q) => {
        const s = skill72(play?.skills?.[q]?.s ?? "") ?? filed.get(q);
        if (!s) return [];
        return [
          {
            skill: s.name,
            skillId: s.id,
            level: levels.get(s.id) ?? 0,
            section: s.section === "Math" ? "math" : "rw",
            ...(play?.reviews?.includes(q) ? { review: true } : {}),
          },
        ];
      });
      return { view, picks, seed: seedOf(id) };
    })
  );
}

export type ChallengeToday = {
  day: string;
  questions: { subject: "reading" | "math"; question: StudentQuizQuestion }[];
  /** Answers already given today, by subject. */
  answered: Partial<Record<"reading" | "math", StudentQuizReview>>;
  /** Subjects the student may still answer today (Free: one of the two). */
  open: ("reading" | "math")[];
  multiplier: number;
  streak: number;
  seed: string;
};

/** Today's two challenge questions (one Reading and Writing, one Math), on every plan. */
export async function actionChallengeToday() {
  return wrap(() =>
    timedStart("challenge", async (): Promise<ChallengeToday> => {
      const id = await studentId();
      const now = new Date();
      const day = utcDayKey(now);
      const [reading, math, open, rows, saved] = await Promise.all([
        loadDailySlot("reading", now),
        loadDailySlot("math", now),
        challengeSubjectsLeft(id, day),
        challengeAnswerRows(id),
        savedDays(id),
      ]);
      // one read gives the days for the multiplier and today's answers for the ending
      const days = challengeDaysOf(rows);
      const mine = rows.filter((r) => r.day === day);
      const questions: ChallengeToday["questions"] = [];
      for (const slot of [reading, math])
        if (slot.state === "ready")
          questions.push({ subject: slot.value.subject, question: slot.value.question });
      // answers given on an earlier visit today, graded again (nothing is written), so the ending
      // and its Review cover both questions however the day was split
      const answered: ChallengeToday["answered"] = {};
      for (const m of mine)
        if (questions.some((q) => q.question.id === m.question_id))
          answered[m.subject] = await reviewDailyAnswer(
            m.subject,
            day,
            m.question_id,
            m.student_answer
          )
            .then((r) => r.review)
            .catch(() => undefined);
      return {
        day,
        questions,
        answered,
        open,
        multiplier: multiplierOn(days, day, saved),
        streak: streaks([...new Set([...days.map((d) => d.day), ...saved])].sort(), day).current,
        seed: seedOf(id),
      };
    })
  );
}

const challengeAnswer = z
  .object({
    subject: z.enum(["math", "reading"]),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    questionId: z.string().uuid(),
    answer: z.string().trim().min(1).max(200),
    activeMs: z.number().int().min(0).max(86_400_000).optional(),
  })
  .strict();

/** One question of today's challenge as the student answered it, beside everyone's. */
export type ChallengeResult = {
  subject: "reading" | "math";
  questionId: string;
  ok: boolean;
  answer: string;
  seconds: number | null;
  crowd: Crowd | null;
};

export type ChallengeDone = {
  multiplier: { before: number; after: number };
  streak: { days: number; best: number };
  coins: { total: number; lines: { label: string; coins: number }[]; walletBefore: number };
  results: ChallengeResult[];
};

const CHALLENGE_NOT_SAVED = "Your challenge answer was not saved. Try again.";

/** Banks a finished challenge day's coins (once: the key is unique) and gives what it earned. */
async function bankChallengeDay(
  id: string,
  day: string,
  days: Awaited<ReturnType<typeof challengeDays>>,
  multiplier: number
) {
  const today = days.find((d) => d.day === day)?.answers ?? [];
  const earned = coinsFor({
    activity: "challenge",
    answers: today.map((a) => ({ ok: a.ok, difficulty: 5, level: 1, before: 0 })),
    levelsUp: 0,
    multiplier,
  });
  await bankCoins(id, challengeCoinKey(id, day).key, "challenge", earned);
  return earned;
}

/** Each of today's answers by this student, with how everyone did on the same question. */
async function challengeResults(id: string, day: string): Promise<ChallengeResult[]> {
  const mine = await challengeAnswersOf(id, day);
  return Promise.all(
    mine.map(async (m) => ({
      subject: m.subject,
      questionId: m.question_id,
      ok: m.is_correct,
      answer: m.student_answer,
      seconds: m.active_ms === null ? null : Math.round(m.active_ms / 1000),
      crowd: await challengeCrowd(day, m.subject, m.question_id),
    }))
  );
}

/** One challenge answer: graded, kept, never counted in Free's 100. When the day's last open
 *  question is answered the challenge's coins are banked with the multiplier as it now stands. */
export async function actionAnswerChallenge(input: z.input<typeof challengeAnswer>) {
  return wrap(async () => {
    const id = await studentId();
    const parsed = challengeAnswer.parse(input);
    const open = await challengeSubjectsLeft(id, parsed.day);
    if (!open.includes(parsed.subject)) throw new Error("You already answered this one today.");
    const saved = await savedDays(id);
    const before = multiplierOn(await challengeDays(id), parsed.day, saved);
    const { review } = await reviewDailyAnswer(
      parsed.subject,
      parsed.day,
      parsed.questionId,
      parsed.answer
    );
    const kept = await recordChallengeAnswer({
      day: parsed.day,
      subject: parsed.subject,
      clerkId: id,
      questionId: parsed.questionId,
      answer: parsed.answer,
      correct: review.isCorrect,
      activeMs: parsed.activeMs,
    });
    const left = await challengeSubjectsLeft(id, parsed.day);
    // not written, and still open: the save failed. Never show the key then, or the question could
    // be answered again knowing it (data audit, 2026-12-04). Not written and closed: another tab
    // answered first, and that answer stands.
    if (!kept && left.includes(parsed.subject)) throw new Error(CHALLENGE_NOT_SAVED);
    if (left.length) return { review, done: null };
    const days = await challengeDays(id);
    const after = multiplierOn(days, parsed.day, saved);
    const walletBefore = await coinBalance(id);
    // each subject is answered once a day (above), so the challenge finishes once: no old-key check
    const earned = await bankChallengeDay(id, parsed.day, days, after);
    const run = streaks([...new Set([...days.map((d) => d.day), ...saved])].sort(), parsed.day);
    const done: ChallengeDone = {
      multiplier: { before, after },
      streak: { days: run.current, best: run.longest },
      coins: { total: earned.total, lines: earned.lines, walletBefore },
      results: await challengeResults(id, parsed.day),
    };
    return { review, done };
  });
}

/** A strategy quiz finished (the compass, at the end of a lesson): its coins, once a skill a day.
 *  The client sends the letter it chose for each question; the server grades them against the
 *  lesson's own quiz, so the count of right answers is computed here, never received. The same quiz
 *  taken again on a later day is a repeat, and pays under the repeat rule (coins/earn.ts). */
export async function actionFinishStrategy(input: { skillId: string; answers: (string | null)[] }) {
  return wrap(async () => {
    const id = await studentId();
    const parsed = z
      .object({
        skillId,
        answers: z
          .array(z.enum(["A", "B", "C", "D"]).nullable())
          .min(1)
          .max(STRATEGY_QUIZ_MAX),
      })
      .strict()
      .parse(input);
    const quiz = await strategyQuizFor(parsed.skillId);
    if (!quiz.length || parsed.answers.length !== quiz.length)
      throw new Error("That strategy quiz doesn't match this lesson. Open it again.");
    const [walletBefore, multiplier, before] = await Promise.all([
      coinBalance(id),
      currentMultiplier(id),
      strategyDaysBanked(id, parsed.skillId),
    ]);
    const earned = coinsFor({
      activity: "strategy",
      answers: quiz.map((q, i) => ({
        ok: parsed.answers[i] === "ABCD"[q.right],
        difficulty: 3,
        level: 1,
        before,
      })),
      levelsUp: 0,
      multiplier,
    });
    const day = new Date().toISOString().slice(0, 10);
    const { key, oldKey } = strategyCoinKey(id, parsed.skillId, day);
    const banked = await bankCoins(id, key, "strategy", earned, oldKey);
    return {
      coins: banked ? earned.total : 0,
      lines: banked ? earned.lines : [],
      multiplier,
      walletBefore,
      skill: skill72(parsed.skillId)?.name ?? "",
    };
  });
}

/** Yesterday, when the student's streak broke there and they hold a Streak saver; else null. */
export async function actionSaverOffer() {
  return wrap(async (): Promise<SaverOffer | null> => saverOffer(await studentId()));
}

/** Spends one Streak saver on yesterday. */
export async function actionSpendSaver() {
  return wrap(async () => spendStreakSaver(await studentId()));
}
