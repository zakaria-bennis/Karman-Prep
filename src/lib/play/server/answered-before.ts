/*
 * Server only. What a student answered before a run on its own questions: how many times, for the coin repeat rule
 * (coins/earn.ts), which pays less for a question answered before; and which ones they missed the last time, for the
 * ending, which shows that day beside today (founder, 2026-12-25). Moved out of play-runs.ts (size limit).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";

const db = () => createAdminClient() as unknown as SupabaseClient;

type Earlier = { question_id: string; is_correct: boolean; answered_at: string };

/** Every answer the student gave these questions in other runs, or null when they could not be read. `review`: a
 *  review of mistakes may hold a question missed in the Daily Challenge, and that answer is an earlier one too.
 *  `until`: only answers up to then, for a run paid after it finished. */
async function earlierAnswers(
  clerkId: string,
  runId: string,
  questionIds: readonly string[],
  review: boolean,
  until?: string
): Promise<Earlier[] | null> {
  if (!questionIds.length) return [];
  // every earlier answer, a page at a time (one read stops at 1,000 rows: read-all.ts)
  const quizzes = readAll<Earlier>((from, to) => {
    const answers = db()
      .from("quiz_run_responses")
      .select("question_id, run_id, is_correct, answered_at")
      .eq("student_id", clerkId)
      .in("question_id", questionIds as string[])
      .neq("run_id", runId);
    return (until ? answers.lte("answered_at", until) : answers)
      .order("id", { ascending: true })
      .range(from, to);
  });
  const challenges = review
    ? readAll<Earlier>((from, to) => {
        const answers = db()
          .from("daily_challenge_answers")
          .select("question_id, is_correct, answered_at")
          .eq("student_id", clerkId)
          .in("question_id", questionIds as string[]);
        return (until ? answers.lte("answered_at", until) : answers)
          .order("day", { ascending: true })
          .order("subject", { ascending: true })
          .range(from, to);
      })
    : [];
  return Promise.all([quizzes, challenges]).then(
    (rows) => rows.flat(),
    (e: unknown) => {
      console.error("[play] repeats not read", (e as Error)?.message);
      return null;
    }
  );
}

function timesOf(rows: readonly Earlier[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) out.set(r.question_id, (out.get(r.question_id) ?? 0) + 1);
  return out;
}

/** How many times the student answered each question before this run, or null when that could not be
 *  read (never "none": a repeat would be paid in full). */
export async function answeredBefore(
  clerkId: string,
  runId: string,
  questionIds: readonly string[],
  review: boolean,
  until?: string
): Promise<Map<string, number> | null> {
  const rows = await earlierAnswers(clerkId, runId, questionIds, review, until);
  return rows && timesOf(rows);
}

/** What they missed, or left without an answer, on these questions in full-length exams they have FINISHED. */
async function missedInExams(clerkId: string, questionIds: readonly string[]): Promise<Earlier[]> {
  const { data, error } = await db()
    .from("exam_responses")
    .select("question_id, is_correct, exam_sittings!inner(completed_at)")
    .eq("student_id", clerkId)
    .in("question_id", questionIds as string[])
    .not("exam_sittings.completed_at", "is", null);
  // without them a mark is left out, which says nothing wrong
  if (error) console.error("[play] exam misses not read", error.message);
  return (
    (data ?? []) as unknown as {
      question_id: string;
      is_correct: boolean;
      exam_sittings: { completed_at: string };
    }[]
  ).map((r) => ({ ...r, answered_at: r.exam_sittings.completed_at }));
}

/** `answeredBefore`, and for each question whose last answer before this run was a miss, when that was. `review`: a
 *  review of mistakes may hold an exam's questions and the Challenge's (no other run is asked about them). */
export async function historyBefore(
  clerkId: string,
  runId: string,
  questionIds: readonly string[],
  review: boolean
): Promise<{ times: Map<string, number> | null; missedAt: Map<string, string> }> {
  const [rows, sat] = await Promise.all([
    earlierAnswers(clerkId, runId, questionIds, review),
    review && questionIds.length ? missedInExams(clerkId, questionIds) : [],
  ]);
  const missedAt = new Map<string, string>();
  // with the quizzes unread, the last answer is not known
  if (!rows) return { times: null, missedAt };
  const last = new Map<string, Earlier>();
  for (const r of [...rows, ...sat]) {
    const known = last.get(r.question_id);
    if (!known || Date.parse(r.answered_at) > Date.parse(known.answered_at))
      last.set(r.question_id, r);
  }
  for (const [id, r] of last) if (r.is_correct === false) missedAt.set(id, r.answered_at);
  return { times: timesOf(rows), missedAt };
}
