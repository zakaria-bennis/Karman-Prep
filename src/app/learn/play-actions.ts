"use server";
// The portal's activities (overnight build, 2026-11-22, Quiz modes): start a skill set, endless run,
// review or time trial; the Daily 10's mix; the two challenge questions; a strategy quiz's coins; a
// Second chance; and the admin-only "Generated" mark. Answers to runs go through the existing
// actionAnswerRunQuestion and actionResumeRun (quiz-run-actions.ts). Every input is checked with Zod.
// What a page reads when it opens is not here: GET /api/play/state (actions run one at a time).
import { z } from "zod";
import { PlanLimitError, challengeSubjectsLeft } from "@/lib/assembler/plan-gate";
import { CHALLENGE_SUBJECTS, challengeSubjectsOpen } from "@/lib/plans";
import { PaceError } from "@/lib/assembler/pace-guard";
import { beginTrial } from "@/lib/assembler/time-trial-run";
import { openDailyTenRun, startDomainQuiz, withNext } from "@/lib/assembler/runs";
import { startAnswerReads } from "@/lib/student/skill-levels-server";
import { dayKey } from "@/lib/student/streak";
import type { RunView } from "@/lib/assembler/run-types";
import { loadDailySlot, reviewDailyAnswer } from "@/lib/daily-challenge/server";
import { CLOSE } from "@/lib/quiz-session";
import { spendStreakSaver } from "@/lib/play/server/saver";
import {
  CHALLENGE_CLOSED,
  CHALLENGE_REPLACED,
  challengeDayKey,
} from "@/lib/daily-challenge/selection";
import {
  challengeAnswersOf,
  challengeCrowd,
  recordChallengeAnswer,
} from "@/lib/daily-ten/challenge";
import type { Crowd } from "@/lib/daily-challenge/crowd";
import { coinsFor } from "@/lib/coins/earn";
import { challengeDaysOf, multiplierOn } from "@/lib/coins/multiplier";
import { challengeCoinKey, strategyCoinKey } from "@/lib/coins/award-keys";
import { skill72 } from "@/lib/skills/ids72";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import {
  bankCoins,
  challengeDays,
  challengeAnswerRows,
  coinBalance,
  coinsBanked,
  currentMultiplierRead,
  paidForAsk,
  savedDaysRead,
  strategyDaysBanked,
} from "@/lib/play/server/coins";
import { STRATEGY_QUIZ_MAX, strategyQuizFor } from "@/lib/lessons";
import { loadLevels72 } from "@/lib/play/server/levels72";
import { startClassWork } from "@/lib/play/server/class-work";
import { startEndless, startReview, startSkillSet } from "@/lib/play/server/play-runs";
import { spendSecondChance } from "@/lib/play/server/second-chance";
import { skills72Of } from "@/lib/play/server/pool72";
import { startTrial } from "@/lib/play/server/trials";
import {
  CLASS_WORK_DONE,
  PRACTICE_ENDED,
  PRACTICE_OVER,
  HOMEWORK_BACK,
  HOMEWORK_FINISHED,
  HOMEWORK_TAKEN_BACK,
  NOTHING,
  NOTHING_TO_REVIEW,
} from "@/lib/play/nothing-to-review";
import type { Level72, PlayScope, TrialScope } from "@/lib/play/types";
import { sourceInRun } from "@/lib/assembler/variant-source";
import { timedStart } from "@/lib/perf/start-timing";
import { lessonOpened } from "@/lib/lessons/progress";
import { scopeSchema, skill72IdSchema, trialScopeSchema } from "@/lib/play/scope-schema";
import { seedOf } from "@/lib/play/server/shuffle-seed";
import { starting, studentId } from "@/lib/play/server/student-id";
import { usedUpIn } from "@/lib/play/server/used-up";

export type PlayActionResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; limit?: boolean };

/** Never show database or stack details to a student. */
const SAY: Record<string, string> = {
  "Student access required": "Sign in with a student account to practice.",
  "No distinct approved questions are available":
    "Not enough questions here yet. Try another skill.",
  [NOTHING]: NOTHING_TO_REVIEW,
  [HOMEWORK_BACK]: HOMEWORK_TAKEN_BACK,
  [CLASS_WORK_DONE]: HOMEWORK_FINISHED,
  [PRACTICE_OVER]: PRACTICE_ENDED,
  "No second chances left": "No Second chances left. Buy one on Rewards.",
  "No second chance here": "A Second chance can't be used here.",
  "There is no missed day to save.": "No missed day to save.",
  "Your streak saver was not used. Try again.": "Your streak saver was not used. Try again.",
  "You have no streak savers left.": "No Streak savers left.",
  "You already answered this one today.": "You already answered this one today.",
  // the error screen's Try again opens the Challenge anew (PlayLayer askAgain), so these lead there
  [CHALLENGE_CLOSED]: "This Challenge has closed. A new one is ready.",
  [CHALLENGE_REPLACED]: "This question was just replaced. A new one is ready.",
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

const skillId = skill72IdSchema;

/** A read started before it is known to be needed: a failure surfaces only when it is awaited. */
const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);

export type Started = { view: RunView; seed: string };

export async function actionStartSkillSet(input: { skillId: string; aim?: "easier" | "harder" }) {
  return wrap(() =>
    timedStart("set", async (): Promise<Started> => {
      const { id, allowed } = await starting();
      const parsed = z
        .object({ skillId, aim: z.enum(["easier", "harder"]).optional() })
        .strict()
        .parse(input);
      return {
        view: await startSkillSet(id, parsed.skillId, withNext, parsed.aim, allowed),
        seed: seedOf(id),
      };
    })
  );
}

/** A Domain quiz set as homework: about 12 questions across the Domain's skills. */
export async function actionStartDomainQuiz(input: { domainId: string }) {
  return wrap(() =>
    timedStart("domain", async (): Promise<Started> => {
      const { id, allowed } = await starting();
      const { domainId } = z
        .object({ domainId: z.string().min(1).max(60) })
        .strict()
        .parse(input);
      return { view: await startDomainQuiz(id, domainId, allowed), seed: seedOf(id) };
    })
  );
}

export async function actionStartEndless(input: { scope: PlayScope }) {
  return wrap(() =>
    // a fixed label: the input is not trusted until Zod has parsed it, inside
    timedStart("endless", async (): Promise<Started> => {
      const { id, allowed } = await starting();
      const { scope } = z.object({ scope: scopeSchema }).strict().parse(input);
      const view = await startEndless(id, scope, withNext, allowed);
      // an open run is given back as it stands, also when the plan has no question left for it
      const usedUp = await usedUpIn(id, view);
      if (usedUp) throw new PlanLimitError(usedUp);
      return { view, seed: seedOf(id) };
    })
  );
}

export async function actionStartReview(input: {
  skillId?: string;
  questionIds?: string[];
  exam?: number;
  homeworkId?: string;
  classWork?: string;
}) {
  return wrap(() =>
    timedStart("review", async (): Promise<Started> => {
      const { id, allowed } = await starting("none");
      const parsed = z
        .object({
          skillId: skillId.optional(),
          questionIds: z.array(z.string().uuid()).max(50).optional(),
          exam: z.number().int().min(1).max(99).optional(),
          homeworkId: z.string().uuid().optional(),
          classWork: z.string().uuid().optional(),
        })
        .strict()
        .parse(input);
      // the class goes over it together, so its letters are the same for everyone: no seed, no shuffle
      if (parsed.classWork)
        return { view: await startClassWork(id, parsed.classWork, allowed), seed: "" };
      return { view: await startReview(id, parsed, allowed), seed: seedOf(id) };
    })
  );
}

/** `wait`: its questions are made ready behind its placard, and the clock waits for Start. */
export async function actionStartTrial(input: { scope: TrialScope; wait?: boolean }) {
  return wrap(() =>
    timedStart("trial", async (): Promise<Started> => {
      const { id, allowed } = await starting();
      const { scope, wait } = z
        .object({ scope: trialScopeSchema, wait: z.boolean().optional() })
        .strict()
        .parse(input);
      // the server's clock beside the round: its countdown runs from the server's start
      const view = await startTrial(id, scope, wait, allowed);
      return { view: { ...view, serverNow: new Date().toISOString() }, seed: seedOf(id) };
    })
  );
}

/** Start was pressed on a trial made ready behind its placard: its clock starts now. */
/** `ago`: Start was pressed this long ago (ms), and is only heard now. */
export async function actionBeginTrial(input: { runId: string; ago?: number }) {
  return wrap(async () => {
    const id = await studentId();
    const { runId, ago } = z
      .object({ runId: z.string().uuid(), ago: z.number().min(0).optional() })
      .strict()
      .parse(input);
    return beginTrial(id, runId, ago);
  });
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

export type DailyPick = {
  skill: string;
  skillId: string;
  level: Level72;
  section: "rw" | "math";
  /** A spaced review of a skill that was due. */
  review?: boolean;
};

/** Today's Daily 10 (opened, the same ten all day) and the skills its ten come from. */
export async function actionDailyMix() {
  return wrap(() =>
    timedStart("daily10", async () => {
      const { id, allowed } = await starting("none");
      // the student's levels are read beside the run, and the run is not read a second time
      // (speed pass, 2026-12-03)
      // every answer is read once for both (it was read twice; data audit review, 2026-12-04)
      const reads = startAnswerReads(id);
      const levelsRead = loadLevels72(id, undefined, reads);
      levelsRead.catch(() => undefined);
      const { view, run } = await openDailyTenRun(id, reads, allowed, levelsRead);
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
  seed: string;
};

/** Today's two challenge questions (one Reading and Writing, one Math), on every plan. */
export async function actionChallengeToday() {
  return wrap(() =>
    timedStart("challenge", async (): Promise<ChallengeToday> => {
      const { id, allowed } = await starting("none");
      const now = new Date();
      const day = challengeDayKey(now);
      const mineRead = early(
        Promise.all([challengeSubjectsLeft(id, day), challengeAnswerRows(id), savedDaysRead(id)])
      );
      await allowed;
      // finding the day's questions can keep a copy of them for everyone: only for a student
      const [reading, math, [open, rows, savedRead]] = await Promise.all([
        loadDailySlot("reading", now),
        loadDailySlot("math", now),
        mineRead,
      ]);
      const saved = savedRead ?? [];
      // one read gives the days for the multiplier and today's answers for the ending
      const days = challengeDaysOf(rows);
      const mine = rows.filter((r) => r.day === day);
      // today finished but its coins never banked (the answer's read-back failed): bank them now,
      // once (the key is unique). Today only: earlier days were also paid by the old daily page. Not
      // with the saver days unread (they set the multiplier), and not when banked already.
      if (
        savedRead &&
        !challengeSubjectsOpen(mine.map((r) => r.subject)).length &&
        !(await coinsBanked(id, challengeCoinKey(id, day).key))
      )
        await bankChallengeDay(id, day, days, multiplierOn(days, day, savedRead));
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
  coins: { total: number; lines: { label: string; coins: number }[]; walletBefore: number };
  results: ChallengeResult[];
};

/** A challenge answer the database did not keep: its own error, logged by `wrap`. The student sees
 *  the generic failure message until the founder approves a line of its own (add it to SAY). */
const CHALLENGE_NOT_SAVED = "challenge answer not saved";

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
  const banked = await bankCoins(id, challengeCoinKey(id, day).key, "challenge", earned);
  return { earned, banked };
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

/** The days as they were before one of `day`'s answers. */
function without(
  days: Awaited<ReturnType<typeof challengeDays>>,
  day: string,
  ok: boolean
): Awaited<ReturnType<typeof challengeDays>> {
  return days.map((d) => {
    if (d.day !== day) return d;
    const at = d.answers.findIndex((a) => a.ok === ok);
    return { ...d, answers: d.answers.filter((_, i) => i !== at) };
  });
}

/** One challenge answer: graded, kept, never counted in Free's 100. When the day's last open
 *  question is answered the challenge's coins are banked with the multiplier as it now stands. */
export async function actionAnswerChallenge(input: z.input<typeof challengeAnswer>) {
  return wrap(async () => {
    const { id, allowed } = await starting("none");
    const parsed = challengeAnswer.parse(input);
    // what the answer needs of the student is read beside the check of who they are
    const mineRead = early(
      Promise.all([challengeSubjectsLeft(id, parsed.day), savedDaysRead(id), challengeDays(id)])
    );
    await allowed;
    const [open, savedRead, daysBefore] = await mineRead;
    // answered already: its reply was lost on the way, so the answer that was kept is shown again
    const given = open.includes(parsed.subject)
      ? undefined
      : (await challengeAnswersOf(id, parsed.day)).find(
          (a) => a.subject === parsed.subject && a.question_id === parsed.questionId
        );
    if (!given && !open.includes(parsed.subject))
      throw new Error("You already answered this one today.");
    const saved = savedRead ?? [];
    const before = multiplierOn(
      given ? without(daysBefore, parsed.day, given.is_correct) : daysBefore,
      parsed.day,
      saved
    );
    const grade = (answer: string) =>
      reviewDailyAnswer(parsed.subject, parsed.day, parsed.questionId, answer);
    const graded = await grade(given?.student_answer ?? parsed.answer);
    let review = graded.review;
    if (graded.close && !given) return CLOSE;
    const kept = given
      ? false
      : await recordChallengeAnswer({
          day: parsed.day,
          subject: parsed.subject,
          clerkId: id,
          questionId: parsed.questionId,
          answer: parsed.answer,
          correct: review.isCorrect,
          activeMs: parsed.activeMs,
        });
    // what is kept now, read back. Not written and not there: the save failed, so the key is never
    // shown, or the question, still open, could be answered again knowing it (data audit,
    // 2026-12-04). A read that fails counts as nothing kept, so in an outage the key stays hidden and
    // the day's coins are never banked from a short list under its one-time key (data audit review).
    // Not written but there: another tab answered first, and that answer stands. Written but not read
    // back (a failed read): read once more, and count this answer as kept either way.
    const has = (rows: { subject: string }[]) => rows.some((a) => a.subject === parsed.subject);
    // the day's last question, as far as is known: the days are read again beside what was kept
    const daysRead = open.length === 1 && !given ? early(challengeDays(id)) : null;
    let mine = await challengeAnswersOf(id, parsed.day);
    if (kept && !has(mine)) mine = await challengeAnswersOf(id, parsed.day);
    const subjects = new Set(mine.map((a) => a.subject));
    if (kept) subjects.add(parsed.subject);
    const left = challengeSubjectsOpen([...subjects]);
    if (!kept && left.includes(parsed.subject)) throw new Error(CHALLENGE_NOT_SAVED);
    // the other tab's answer is the one that stands, so it is the one shown
    const stands = mine.find((a) => a.subject === parsed.subject);
    if (!kept && !given && stands && stands.student_answer !== parsed.answer)
      review = (await grade(stands.student_answer)).review;
    if (left.length) return { review, done: null };
    const days = await (daysRead ?? challengeDays(id));
    // the coins come from the day as read: a read short of the day's answers banks nothing now (the
    // key is one-time), and the challenge banks the finished day when it next opens
    const today = days.find((d) => d.day === parsed.day)?.answers.length ?? 0;
    // the saver days unread: the multiplier could read low, so nothing is banked now either
    if (today < CHALLENGE_SUBJECTS.length || !savedRead) return { review, done: null };
    const after = multiplierOn(days, parsed.day, saved);
    // the answers beside everyone's do not wait for the coins
    const resultsRead = early(challengeResults(id, parsed.day));
    // each subject is answered once a day (above), so the challenge finishes once: no old-key check
    const { earned, banked } = await bankChallengeDay(id, parsed.day, days, after);
    // the wallet after banking: it holds these coins when this request banked them or another tab
    // did first, and the count-up then starts below them (data audit review, 2026-12-05)
    const balance = await coinBalance(id);
    const inWallet =
      banked || (earned.total > 0 && (await coinsBanked(id, challengeCoinKey(id, parsed.day).key)));
    const walletBefore = inWallet ? Math.max(0, balance - earned.total) : balance;
    const done: ChallengeDone = {
      multiplier: { before, after },
      coins: { total: earned.total, lines: earned.lines, walletBefore },
      results: await resultsRead,
    };
    return { review, done };
  });
}

/** A strategy quiz finished (the compass, at the end of a lesson): its coins, once a skill a day.
 *  The client sends the letter it chose for each question; the server grades them against the
 *  lesson's own quiz, so the count of right answers is computed here, never received. The same quiz
 *  taken again on a later day is a repeat, and pays under the repeat rule (coins/earn.ts).
 *  `ask` names this finish: asked for again because the answer was lost, it says what was paid. */
export async function actionFinishStrategy(input: {
  skillId: string;
  answers: (string | null)[];
  ask?: string;
}) {
  return wrap(async () => {
    const id = await studentId();
    const parsed = z
      .object({
        skillId,
        answers: z
          .array(z.enum(["A", "B", "C", "D"]).nullable())
          .min(1)
          .max(STRATEGY_QUIZ_MAX),
        ask: z.string().uuid().optional(),
      })
      .strict()
      .parse(input);
    const quiz = await strategyQuizFor(parsed.skillId);
    if (!quiz.length || parsed.answers.length !== quiz.length)
      throw new Error("That strategy quiz doesn't match this lesson. Open it again.");
    const [walletBefore, multiplierRead, before, opened] = await Promise.all([
      coinBalance(id),
      currentMultiplierRead(id),
      strategyDaysBanked(id, parsed.skillId),
      lessonOpened(id, parsed.skillId),
    ]);
    const earned = coinsFor({
      activity: "strategy",
      answers: quiz.map((q, i) => ({
        ok: parsed.answers[i] === "ABCD"[q.right],
        difficulty: 3,
        level: 1,
        before: before ?? 0,
      })),
      levelsUp: 0,
      multiplier: multiplierRead ?? 1,
    });
    const multiplier = multiplierRead ?? 1;
    // the Central day, as the streak and the Daily 10 count it
    const day = dayKey(new Date());
    const { key, oldKey } = strategyCoinKey(id, parsed.skillId, day);
    // the multiplier or the earlier days unread: nothing banked now, so the key stays free and
    // taking the quiz again today banks what it is worth (data audit review, 2026-12-05)
    const banked =
      // the quiz is the end of the skill's lesson: it pays once the lesson has been opened
      opened &&
      multiplierRead !== null &&
      before !== null &&
      (await bankCoins(id, key, "strategy", earned, oldKey, parsed.ask));
    const skill = skill72(parsed.skillId)?.name ?? "";
    const paid = !banked && parsed.ask ? await paidForAsk(id, key, parsed.ask) : null;
    if (paid)
      return {
        coins: paid.total,
        lines: paid.lines,
        multiplier: paid.multiplier,
        // the wallet holds these coins already: the ending counts up from below them
        walletBefore: Math.max(0, (await coinBalance(id)) - paid.total),
        skill,
      };
    return {
      coins: banked ? earned.total : 0,
      lines: banked ? earned.lines : [],
      multiplier,
      walletBefore,
      skill,
    };
  });
}

/** Spends one Streak saver on yesterday. */
export async function actionSpendSaver() {
  return wrap(async () => spendStreakSaver(await studentId()));
}
