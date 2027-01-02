import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import {
  fetchCatalogQuestionPool,
  withPracticeSources,
} from "@/lib/supabase/queries/catalog-question-pool";
import { loadCatalogQuestionEvidence } from "@/lib/catalog-practice/supabase-store";
import { admitCatalogPool } from "@/lib/catalog-practice/session";
import { toStudentQuizQuestion, toStudentQuizReview } from "@/lib/student-quiz-payload";
import { evaluateQuizAnswer, isCloseAnswer } from "@/lib/quiz-session";
import type { QuizQuestionWithChoices, StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { MAX_DIFFICULTY } from "@/lib/plans/catalog";
import {
  rankDailySkills,
  selectDailyQuestionId,
  challengeDayKey,
  challengeTakes,
  CHALLENGE_CLOSED,
  CHALLENGE_GRACE_MS,
  CHALLENGE_REPLACED,
  type DailySubject,
} from "./selection";
import { readShared, writeShared } from "@/lib/cache/shared";

export interface DailyQuestion {
  day: string;
  subject: DailySubject;
  question: StudentQuizQuestion;
}

export type DailySlot =
  | { state: "ready"; value: DailyQuestion }
  | { state: "empty" }
  | { state: "unavailable" };

/** The Challenge's band: the hardest questions, 5 to 7. It is the same for every student on every plan
 *  (founder, 2026-11-23: the challenge is free for everyone; the site promises "the same two for every
 *  student"). */
export const CHALLENGE_MIN_DIFFICULTY = 5;
export const CHALLENGE_MAX_DIFFICULTY = MAX_DIFFICULTY;

type DailyPick = { question: QuizQuestionWithChoices; skillId: string };

/** Finding the day's pick reads whole skill pools: 6 to 8 seconds on the walk of 2026-12-01, and 11.8
 *  and 27.2 seconds for the first two visits after the deploy of 2026-12-03, with the Worker's clock
 *  showing almost all of it spent waiting on the database. It used to be found again whenever the
 *  ten-minute copy had run out (in memory and in the shared cache), so on a quiet site, and after each
 *  deploy, nearly every visit paid for it. Now it is found once a day: the pick is kept for the rest of its day, in this server's memory and in the Worker's shared
 *  cache, and every ten minutes only its one question is checked again (a few small reads). A question
 *  taken down during the day still leaves within ten minutes: the check fails and the day's pick is
 *  found again, as before. A question that joins the pool during the day no longer replaces the pick,
 *  so every student keeps the same question all day. */
const PICK_CHECKED_MS = 10 * 60_000;

type CheckedPick = { pick: DailyPick; checkedAt: number };
/** This server's last pick for each subject today, kept past its ten minutes so that it is checked
 *  again rather than found again. Only finished values, never a read in flight: on Cloudflare Workers a promise started by one
 *  request must not be awaited by another.
 *  Every copy is served only while its own last check is under ten minutes old, wherever it was
 *  checked: a server that takes a nine-minute-old shared copy serves it one more minute, not ten (the
 *  first version timed memory from the moment it took the copy, so a question taken down could stay
 *  nearly twenty minutes). A question taken down or edited therefore leaves within ten minutes of its
 *  last check on any server. The shared copy's address carries the build's stamp
 *  (src/lib/cache/shared.ts): a deploy never reads a copy kept all day in an older build's shape. */
const lastPicks = new Map<string, CheckedPick>();

/** A full find takes 10 to 27 seconds; when one fails, this server shows "unavailable" for a minute
 *  before trying again, instead of starting another on every request. Only the time is kept, never a
 *  read in flight. */
const FIND_BACKOFF_MS = 60_000;
const findFailedAt = new Map<string, number>();

const sharedName = (subject: DailySubject, day: string) => `daily-pick-v2-${subject}-${day}`;

function isCheckedPick(value: unknown, subject: DailySubject): value is CheckedPick {
  const kept = value as Partial<CheckedPick> | null;
  return (
    typeof kept?.checkedAt === "number" &&
    typeof kept.pick?.skillId === "string" &&
    typeof kept.pick.question?.id === "string" &&
    kept.pick.question.subject === subject
  );
}

/** Seconds the pick is still answered (at least a minute): its day and the hour past it
 *  (CHALLENGE_GRACE_MS), so a late answer never has to find it again. The day
 *  is a Central day: it ends 5 hours after the same UTC date does in summer, 6 in winter. */
function secondsLeftInDay(day: string, now: number): number {
  const utcEnd = Date.parse(`${day}T00:00:00Z`) + 86_400_000;
  const summerEnd = utcEnd + 5 * 3_600_000;
  const end = challengeDayKey(new Date(summerEnd)) === day ? utcEnd + 6 * 3_600_000 : summerEnd;
  return Math.max(60, Math.round((end + CHALLENGE_GRACE_MS - now) / 1000));
}

async function keepPick(
  subject: DailySubject,
  day: string,
  pick: DailyPick,
  now: number
): Promise<DailyPick> {
  const kept: CheckedPick = { pick, checkedAt: now };
  for (const key of lastPicks.keys()) {
    const other = key.slice(key.indexOf(":") + 1);
    if (other !== day && !challengeTakes(other, new Date(now))) lastPicks.delete(key);
  }
  lastPicks.set(`${subject}:${day}`, kept);
  await writeShared(sharedName(subject, day), kept, secondsLeftInDay(day, now));
  return pick;
}

const fresh = (copy: CheckedPick, now: number): boolean =>
  copy.checkedAt <= now && now - copy.checkedAt < PICK_CHECKED_MS;

async function loadDailyQuestion(subject: DailySubject, day: string): Promise<DailyPick | null> {
  const now = Date.now();
  const key = `${subject}:${day}`;
  const mine = lastPicks.get(key);
  if (mine && fresh(mine, now)) return mine.pick;
  const shared = await readShared<unknown>(sharedName(subject, day));
  // the most recently checked copy, this server's or the shared one
  const kept = [lastPicks.get(key), isCheckedPick(shared, subject) ? shared : undefined]
    .filter((copy): copy is CheckedPick => copy !== undefined && copy.checkedAt <= now)
    .sort((a, b) => b.checkedAt - a.checkedAt)[0];
  if (kept && fresh(kept, now)) {
    lastPicks.set(key, kept);
    return kept.pick;
  }
  if (kept) {
    const still = await checkDailyQuestion(subject, kept.pick);
    if (still) return keepPick(subject, day, still, now);
  }
  const failed = findFailedAt.get(key);
  if (failed !== undefined && now - failed < FIND_BACKOFF_MS)
    throw new Error("The day's challenge could not be found a moment ago; trying again shortly.");
  let found: DailyPick | null;
  try {
    found = await findDailyQuestion(subject, day);
  } catch (error) {
    findFailedAt.set(key, now);
    throw error;
  }
  findFailedAt.delete(key);
  if (found) return keepPick(subject, day, found, now);
  lastPicks.delete(key);
  return null;
}

/** For tests: forget the kept picks (this server's memory only; the shared cache is the Worker's). */
export const forgetDailyPicks = () => {
  lastPicks.clear();
  findFailedAt.clear();
};

/**
 * A skill's hard questions for a subject that pass the admission check practice uses, in pool order.
 * `onlyIds` limits the read to those questions (the same checks, on a few rows instead of the skill).
 */
async function admittedHardPool(
  subject: DailySubject,
  skillId: string,
  onlyIds?: readonly string[]
): Promise<{ pool: QuizQuestionWithChoices[]; admitted: string[] }> {
  const minimumDifficulty = CHALLENGE_MIN_DIFFICULTY;
  const maxDifficulty = CHALLENGE_MAX_DIFFICULTY;
  const scope = { skillId, minimumDifficulty, maximumDifficulty: maxDifficulty };
  // the check of a kept question must tell a failed read from a question that is gone, so its
  // variants' real questions are checked strictly here; a full find keeps the pool's own rule
  const read = await (onlyIds
    ? fetchCatalogQuestionPool(scope, "practice", { onlyIds, deferSourceCheck: true }).then(
        (rows) => withPracticeSources(rows, { onReadError: "throw" })
      )
    : fetchCatalogQuestionPool(scope));
  const pool = read.filter(
    (row) =>
      row.subject === subject &&
      row.difficulty_level >= minimumDifficulty &&
      row.difficulty_level <= maxDifficulty &&
      (!onlyIds || onlyIds.includes(row.id))
  );
  if (!pool.length) return { pool, admitted: [] };
  const admitted = admitCatalogPool(
    skillId,
    pool,
    await loadCatalogQuestionEvidence(pool.map((row) => row.id))
  ).map((item) => item.binding.questionId);
  return { pool, admitted };
}

/** The kept pick, read fresh, when its question still passes every check; null when it does not.
 *  A failed read throws instead (the day shows "unavailable" and the pick is checked again next
 *  time), so a passing database error never changes the day's question. */
async function checkDailyQuestion(
  subject: DailySubject,
  kept: DailyPick
): Promise<DailyPick | null> {
  const id = kept.question.id;
  const { pool, admitted } = await admittedHardPool(subject, kept.skillId, [id]);
  const question = admitted.includes(id) ? pool.find((row) => row.id === id) : undefined;
  return question ? { question, skillId: kept.skillId } : null;
}

/**
 * Today's hard question for a subject, drawn from the live catalog pools.
 * Skills are tried in today's order (the day's domain first); the first with an eligible question from
 * difficulty 5 to 7 supplies it.
 * Eligibility is the same admission check practice uses.
 */
async function findDailyQuestion(subject: DailySubject, day: string): Promise<DailyPick | null> {
  for (const skillId of rankDailySkills(CATALOG_SKILLS, subject, day)) {
    const { pool, admitted } = await admittedHardPool(subject, skillId);
    if (!pool.length) continue;
    const id = selectDailyQuestionId(admitted, subject, day);
    if (id) {
      const question = pool.find((row) => row.id === id);
      return question ? { question, skillId } : null;
    }
  }
  return null;
}

/** Today's challenge question for a subject: the same for every student. */
export async function loadDailySlot(subject: DailySubject, asOf = new Date()): Promise<DailySlot> {
  const day = challengeDayKey(asOf);
  try {
    const found = await loadDailyQuestion(subject, day);
    if (!found) return { state: "empty" };
    return {
      state: "ready",
      value: { day, subject, question: { ...toStudentQuizQuestion(found.question), hint: null } },
    };
  } catch (error) {
    console.error("[daily challenge] reviewed question read failed", error);
    return { state: "unavailable" };
  }
}

/** Grades a daily answer: no learner record is created and no key is sent before an answer. The
 *  question's difficulty and skill come back beside the review (for points), never to the client. */
export async function reviewDailyAnswer(
  subject: DailySubject,
  day: string,
  questionId: string,
  answer: string
): Promise<{
  review: StudentQuizReview;
  /** Right, but not as the SAT takes it: a new answer is asked for again, and nothing is kept. */
  close: boolean;
  difficulty: number;
  skillId: string | null;
}> {
  if (!challengeTakes(day, new Date())) throw new Error(CHALLENGE_CLOSED);
  const found = await loadDailyQuestion(subject, day);
  if (!found || found.question.id !== questionId) {
    throw new Error(CHALLENGE_REPLACED);
  }
  const { question, skillId } = found;
  if (answer.length > 200 || !answer.trim())
    throw new Error("Enter an answer before revealing it.");
  if (
    question.answer_format === "multiple_choice" &&
    !question.answer_choices.some((choice) => choice.letter === answer)
  ) {
    throw new Error("Choose one of the displayed answers.");
  }
  const isCorrect = evaluateQuizAnswer(answer, question);
  // coins are the caller's: only a student's first answer of the day earns (actionAnswerChallenge)
  return {
    review: { ...toStudentQuizReview(question, isCorrect, answer), points: 0 },
    close: isCloseAnswer(answer, question),
    difficulty: question.difficulty_level,
    skillId,
  };
}
