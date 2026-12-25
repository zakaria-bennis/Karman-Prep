import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import { MODULE_ORDER, type ModuleKey } from "@/lib/exams/plan";
import {
  QUESTION_ORIGIN,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** A mistake still to put right. `exam`: the full-length exam the question belongs to; its questions are
 *  read as an exam's are (src/lib/exams/questions.ts), since no practice pool holds them. */
export type Missed = {
  questionId: string;
  catalogSkillId: string;
  sourceId: string;
  at: string;
  exam?: number;
};

type ExamMiss = {
  question_id: string;
  module: ModuleKey;
  position: number;
  exam_sittings: { form: number; completed_at: string };
};

/** What the student missed, or left without an answer, in the full-length exams they have FINISHED, in the
 *  exam's order. Never one still being taken: its answers stay on the server until it is scored. */
const examMisses = (clerkId: string) =>
  readAll<ExamMiss>(
    (from, to) =>
      db()
        .from("exam_responses")
        .select(
          "question_id, module, position, exam_sittings!inner(student_id, form, completed_at)"
        )
        .eq("exam_sittings.student_id", clerkId)
        .not("exam_sittings.completed_at", "is", null)
        .eq("is_correct", false)
        .order("sitting_id", { ascending: true })
        .order("question_id", { ascending: true })
        .range(from, to) as unknown as PromiseLike<{
        data: ExamMiss[] | null;
        error: { message: string } | null;
      }>
  ).then((rows) =>
    rows.sort(
      (a, b) =>
        MODULE_ORDER.indexOf(a.module) - MODULE_ORDER.indexOf(b.module) || a.position - b.position
    )
  );

type Wrong = {
  question_id: string;
  skill_id: string;
  is_correct: boolean;
  answered_at: string;
} & WithQuestionOrigin;

/** The student's mistakes still to put right, in quizzes and in finished full-length exams (founder,
 *  2026-12-24): questions whose latest answer was wrong, newest first. A few short reads whatever the
 *  student's history (data audit review, 2026-12-04): their wrong answers, then their right answers to just those questions; a question answered right after its
 *  last wrong answer is put right. Reading every answer cost a read per 1,000 on a quiz start. A
 *  failed read throws, never an empty list that would read as "nothing to review". */
export async function missedQuestions(clerkId: string): Promise<Missed[]> {
  const quizzes = readAll<Wrong>((from, to) =>
    db()
      .from("quiz_run_responses")
      .select(
        `question_id, skill_id, is_correct, answered_at, quiz_runs!inner(student_id), ${QUESTION_ORIGIN}`
      )
      .eq("quiz_runs.student_id", clerkId)
      .eq("is_correct", false)
      .order("answered_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to)
  );
  const [wrong, exams] = await Promise.all([quizzes, examMisses(clerkId)]);
  // each question's latest wrong answer, newest first
  const latest = new Map<string, Missed>();
  for (const r of wrong)
    if (!r.is_correct && !latest.has(r.question_id))
      latest.set(r.question_id, {
        questionId: r.question_id,
        catalogSkillId: r.skill_id,
        sourceId: sourceOfAnswer(r),
        at: r.answered_at,
      });
  for (const r of exams) {
    const { form, completed_at } = r.exam_sittings;
    const again = latest.get(r.question_id);
    // missed in the exam and missed again in a review since: the later miss counts
    if (again) again.exam = form;
    else
      latest.set(r.question_id, {
        questionId: r.question_id,
        catalogSkillId: "",
        sourceId: r.question_id,
        at: completed_at,
        exam: form,
      });
  }
  if (!latest.size) return [];
  // each of those questions' latest right answer, in chunks a URL can hold, side by side
  const ids = [...latest.keys()];
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
  const right = (
    await Promise.all(
      parts.map((part) =>
        readAll<{ question_id: string; is_correct: boolean; answered_at: string }>((from, to) =>
          db()
            .from("quiz_run_responses")
            .select("question_id, is_correct, answered_at, quiz_runs!inner(student_id)")
            .eq("quiz_runs.student_id", clerkId)
            .eq("is_correct", true)
            .in("question_id", part)
            .order("id", { ascending: true })
            .range(from, to)
        )
      )
    )
  ).flat();
  const putRight = new Map<string, string>();
  for (const r of right)
    if (
      r.is_correct &&
      latest.has(r.question_id) &&
      r.answered_at > (putRight.get(r.question_id) ?? "")
    )
      putRight.set(r.question_id, r.answered_at);
  const time = (at: string | undefined) => (at ? Date.parse(at) : 0);
  return [...latest.values()]
    .filter((m) => time(putRight.get(m.questionId)) <= time(m.at))
    .sort((a, b) => time(b.at) - time(a.at));
}
