import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { fetchCatalogQuestionPool } from "@/lib/supabase/queries/catalog-question-pool";
import { loadCatalogQuestionEvidence } from "@/lib/catalog-practice/supabase-store";
import { admitCatalogPool } from "@/lib/catalog-practice/session";
import { toStudentQuizQuestion, toStudentQuizReview } from "@/lib/student-quiz-payload";
import { evaluateQuizAnswer } from "@/lib/quiz-session";
import type { QuizQuestionWithChoices, StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { MAX_DIFFICULTY } from "@/lib/plans/catalog";
import { rankDailySkills, selectDailyQuestionId, utcDayKey, type DailySubject } from "./selection";
import { keepFor } from "./keep";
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

/** The day's pick is the same for every student, and finding it reads a whole skill's pool: 6 to 8
 *  seconds on the walk of 2026-12-01, once to open the challenge and once more for each answer. It is
 *  kept in this server's memory and (speed pass, 2026-12-03) in the Worker's shared cache, so a fresh
 *  server finds it at once too (an 8.7 second wait to open the challenge was measured on the live site
 *  that day). A question taken down during the day leaves within ten minutes: the shared copy lives
 *  five, and a server that takes one near its end keeps it five more. */
const PICK_SHARED_MS = 5 * 60_000;
const PICK_MEMORY_MS = 5 * 60_000;
const picks = keepFor<DailyPick>(PICK_MEMORY_MS);

const loadDailyQuestion = (subject: DailySubject, day: string): Promise<DailyPick | null> =>
  picks.get(`${subject}:${day}`, async () => {
    const name = `daily-pick-${subject}-${day}`;
    const shared = await readShared<DailyPick>(name);
    if (shared?.question?.id && shared.skillId) return shared;
    const found = await findDailyQuestion(subject, day);
    if (found) await writeShared(name, found, PICK_SHARED_MS / 1000);
    return found;
  });

/** For tests: forget the kept picks. */
export const forgetDailyPicks = () => picks.clear();

/**
 * Today's hard question for a subject, drawn from the live catalog pools.
 * Skills are tried in today's rotating order; the first with an eligible question from
 * difficulty 5 to 7 supplies it.
 * Eligibility is the same admission check practice uses.
 */
async function findDailyQuestion(subject: DailySubject, day: string): Promise<DailyPick | null> {
  const minimumDifficulty = CHALLENGE_MIN_DIFFICULTY;
  const maxDifficulty = CHALLENGE_MAX_DIFFICULTY;
  for (const skillId of rankDailySkills(CATALOG_SKILLS, subject, day)) {
    const pool = (
      await fetchCatalogQuestionPool({
        skillId,
        minimumDifficulty,
        maximumDifficulty: maxDifficulty,
      })
    ).filter(
      (row) =>
        row.subject === subject &&
        row.difficulty_level >= minimumDifficulty &&
        row.difficulty_level <= maxDifficulty
    );
    if (!pool.length) continue;
    const admitted = admitCatalogPool(
      skillId,
      pool,
      await loadCatalogQuestionEvidence(pool.map((row) => row.id))
    );
    const id = selectDailyQuestionId(
      admitted.map((item) => item.binding.questionId),
      subject,
      day
    );
    if (id) {
      const question = pool.find((row) => row.id === id);
      return question ? { question, skillId } : null;
    }
  }
  return null;
}

/** Today's challenge question for a subject: the same for every student. */
export async function loadDailySlot(subject: DailySubject, asOf = new Date()): Promise<DailySlot> {
  const day = utcDayKey(asOf);
  try {
    const found = await loadDailyQuestion(subject, day);
    if (!found) return { state: "empty" };
    return {
      state: "ready",
      value: { day, subject, question: toStudentQuizQuestion(found.question) },
    };
  } catch (error) {
    console.error("[daily challenge] reviewed question read failed", error);
    return { state: "unavailable" };
  }
}

/** Public response lane: no learner record is created and no key is sent before an answer. */
export async function reviewDailyAnswer(
  subject: DailySubject,
  day: string,
  questionId: string,
  answer: string,
  /** Signed-in students earn points; the public lane passes nothing and keeps no record. */
  reward?: {
    clerkId: string;
    award(input: {
      key: string;
      clerkId: string;
      correct: boolean;
      difficulty: number;
      skillId: string | null;
    }): Promise<0 | 10 | 15>;
  }
): Promise<StudentQuizReview> {
  if (day !== utcDayKey(new Date()))
    throw new Error("A new daily question is available. Refresh the page.");
  const found = await loadDailyQuestion(subject, day);
  if (!found || found.question.id !== questionId) {
    throw new Error("This daily question is no longer available. Refresh the page.");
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
  const points = reward
    ? await reward.award({
        key: `daily:${day}:${subject}`,
        clerkId: reward.clerkId,
        correct: isCorrect,
        difficulty: question.difficulty_level,
        skillId,
      })
    : 0;
  return { ...toStudentQuizReview(question, isCorrect, answer), points };
}
