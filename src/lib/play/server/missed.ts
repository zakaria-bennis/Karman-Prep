import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAllCounted } from "@/lib/db/read-all";
import { MODULE_ORDER, type ModuleKey } from "@/lib/exams/plan";
import { sourceOfAnswer } from "@/lib/assembler/variant-source";
import { IN_BANK, inBank, type BankState } from "../in-bank";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** A mistake still to put right. `exam`: the full-length exam the question belongs to; its questions are
 *  read as an exam's are (src/lib/exams/questions.ts), since no practice pool holds them. */
export type Missed = {
  questionId: string;
  catalogSkillId: string;
  sourceId: string;
  at: string;
  /** How many times it was missed: every wrong answer, in quizzes, exams and the challenge. */
  times?: number;
  exam?: number;
  /** Missed in the Daily Challenge, whose questions are hard ones on every plan: read at every level. */
  challenge?: true;
  /** The question's own tag among the 72, read with the answer; null when it has none. */
  tag: string | null;
};

type OneOf<T> = T | T[] | null | undefined;
/** PostgREST answers a foreign key's embed with one row; the typed client calls it a list. */
const one = <T>(x: OneOf<T>): T | undefined => (Array.isArray(x) ? x[0] : (x ?? undefined));
type Question = BankState & {
  origin?: string | null;
  checks?: unknown;
  question_skills72?: OneOf<{ skill_id: string }>;
};
const QUESTION = `quiz_questions(origin, checks:generator->checks, ${IN_BANK}, question_skills72(skill_id))`;
const tagOf = (question: OneOf<Question>): string | null =>
  one(one(question)?.question_skills72)?.skill_id ?? null;

type ExamMiss = {
  question_id: string;
  module: ModuleKey;
  position: number;
  exam_sittings: { form: number; completed_at: string };
  quiz_questions?: OneOf<Question>;
};

/** What the student missed, or left without an answer, in the full-length exams they have FINISHED, in the
 *  exam's order. Never one still being taken: its answers stay on the server until it is scored. */
const examMisses = (clerkId: string) =>
  readAllCounted<ExamMiss>(
    (from, to, count) =>
      db()
        .from("exam_responses")
        .select(
          `question_id, module, position, exam_sittings!inner(form, completed_at), ${QUESTION}`,
          count
        )
        .eq("student_id", clerkId)
        .not("exam_sittings.completed_at", "is", null)
        .eq("is_correct", false)
        .order("sitting_id", { ascending: true })
        .order("question_id", { ascending: true })
        .range(from, to) as unknown as PromiseLike<{
        data: ExamMiss[] | null;
        error: { message: string } | null;
        count: number | null;
      }>
  ).then((rows) =>
    rows.sort(
      (a, b) =>
        MODULE_ORDER.indexOf(a.module) - MODULE_ORDER.indexOf(b.module) || a.position - b.position
    )
  );

type ChallengeAnswer = {
  question_id: string;
  is_correct: boolean;
  answered_at: string;
  quiz_questions?: OneOf<Question>;
};

/** Every Challenge question the student has answered. One still open today has no row. */
const challengeAnswers = (clerkId: string) =>
  readAllCounted<ChallengeAnswer>(
    (from, to, count) =>
      db()
        .from("daily_challenge_answers")
        .select(`question_id, is_correct, answered_at, ${QUESTION}`, count)
        .eq("student_id", clerkId)
        .order("day", { ascending: false })
        .order("subject", { ascending: true })
        .range(from, to) as unknown as PromiseLike<{
        data: ChallengeAnswer[] | null;
        error: { message: string } | null;
        count: number | null;
      }>
  );

type Wrong = {
  question_id: string;
  skill_id: string;
  answered_at: string;
  quiz_questions?: OneOf<Question>;
};

/** The student's mistakes still to put right, in quizzes, in finished full-length exams (founder,
 *  2026-12-24) and in the Daily Challenge (founder, 2026-12-28): questions whose latest answer was wrong,
 *  newest first; a question answered right after its last wrong answer is put right, and one no longer in
 *  the bank is not asked again (in-bank.ts). The wrong answers, the right ones (their question and time only) and the
 *  exams' misses leave together: a quiz start waits for one round and not two (speed round, 2026-12-27).
 *  A failed read throws, never an empty list that would read as "nothing to review". */
export async function missedQuestions(clerkId: string): Promise<Missed[]> {
  const answers = <T>(columns: string, right: boolean) =>
    readAllCounted<T>(
      (from, to, count) =>
        db()
          .from("quiz_run_responses")
          .select(columns, count)
          .eq("student_id", clerkId)
          .eq("is_correct", right)
          .order("answered_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to) as unknown as PromiseLike<{
          data: T[] | null;
          error: { message: string } | null;
          count: number | null;
        }>
    );
  const [wrong, right, exams, challenges] = await Promise.all([
    answers<Wrong>(`question_id, skill_id, answered_at, ${QUESTION}`, false),
    answers<{ question_id: string; answered_at: string }>("question_id, answered_at", true),
    examMisses(clerkId),
    challengeAnswers(clerkId),
  ]);
  const time = (at: string | undefined) => (at ? Date.parse(at) : 0);
  const gone = new Set(
    [...wrong, ...challenges]
      .filter((r) => !inBank(one(r.quiz_questions)))
      .map((r) => r.question_id)
  );
  // each question's latest wrong answer, newest first
  const latest = new Map<string, Missed>();
  for (const r of wrong)
    if (latest.has(r.question_id)) latest.get(r.question_id)!.times! += 1;
    else
      latest.set(r.question_id, {
        questionId: r.question_id,
        catalogSkillId: r.skill_id,
        sourceId: sourceOfAnswer(r),
        at: r.answered_at,
        times: 1,
        tag: tagOf(r.quiz_questions),
      });
  for (const r of exams) {
    const { form, completed_at } = r.exam_sittings;
    const again = latest.get(r.question_id);
    // missed in the exam and missed again in a review since: the later miss counts
    if (again) {
      again.exam = form;
      again.times! += 1;
    } else
      latest.set(r.question_id, {
        questionId: r.question_id,
        catalogSkillId: "",
        sourceId: r.question_id,
        at: completed_at,
        times: 1,
        exam: form,
        tag: tagOf(r.quiz_questions),
      });
  }
  for (const r of challenges) {
    if (r.is_correct) continue;
    const known = latest.get(r.question_id);
    if (known) {
      known.challenge = true;
      known.times! += 1;
      if (time(r.answered_at) > time(known.at)) known.at = r.answered_at;
    } else
      latest.set(r.question_id, {
        questionId: r.question_id,
        catalogSkillId: "",
        sourceId: sourceOfAnswer(r),
        at: r.answered_at,
        times: 1,
        challenge: true,
        tag: tagOf(r.quiz_questions),
      });
  }
  // each of those questions' latest right answer
  const putRight = new Map<string, string>();
  for (const r of [...right, ...challenges.filter((c) => c.is_correct)])
    if (time(r.answered_at) > time(putRight.get(r.question_id)))
      putRight.set(r.question_id, r.answered_at);
  return [...latest.values()]
    .filter((m) => m.exam !== undefined || !gone.has(m.questionId))
    .filter((m) => time(putRight.get(m.questionId)) <= time(m.at))
    .sort((a, b) => time(b.at) - time(a.at));
}
