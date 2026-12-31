/*
 * Server only. The two daily challenge questions (one Math, one Reading and Writing, the same for
 * every student, chosen by `src/lib/daily-challenge`). A signed-in student's first answer is kept
 * so the ending can show how everyone did.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import { crowdOf, type Crowd, type CrowdRow } from "@/lib/daily-challenge/crowd";

function db(): SupabaseClient {
  return createAdminClient() as unknown as SupabaseClient;
}

/** Keeps the student's first answer for the day; a second answer is ignored. */
export async function recordChallengeAnswer(input: {
  day: string;
  subject: "math" | "reading";
  clerkId: string;
  questionId: string;
  answer: string;
  correct: boolean;
  /** Time worked on the question, from the quiz's record; absent from older callers. */
  activeMs?: number;
}): Promise<boolean> {
  const { data, error } = await db()
    .from("daily_challenge_answers")
    .upsert(
      {
        day: input.day,
        subject: input.subject,
        student_id: input.clerkId,
        question_id: input.questionId,
        student_answer: input.answer,
        is_correct: input.correct,
        ...(input.activeMs === undefined ? {} : { active_ms: input.activeMs }),
      },
      { onConflict: "day,subject,student_id", ignoreDuplicates: true }
    )
    .select("day");
  if (error) console.error("[daily challenge] answer could not be kept", error.message);
  // true only for the call that wrote the day's answer: a repeat (ignored) or a failure is false
  return !error && !!data?.length;
}

/** Everyone's answers to one of today's challenge questions, for the ending. Null on a failed read. */
export async function challengeCrowd(
  day: string,
  subject: "math" | "reading",
  questionId: string
): Promise<Crowd | null> {
  // every answer, a page at a time (one read stops at 1,000 rows; data audit, 2026-12-04)
  const rows = await readAll<CrowdRow>((from, to) =>
    db()
      .from("daily_challenge_answers")
      .select("student_answer, is_correct, active_ms")
      .eq("day", day)
      .eq("subject", subject)
      .eq("question_id", questionId)
      .order("student_id")
      .range(from, to)
  ).catch(() => null);
  return rows ? crowdOf(rows) : null;
}

/** This student's answers today, Reading and Writing first. Empty on a failed read. */
export async function challengeAnswersOf(
  clerkId: string,
  day: string
): Promise<
  {
    subject: "math" | "reading";
    question_id: string;
    student_answer: string;
    is_correct: boolean;
    active_ms: number | null;
  }[]
> {
  const { data, error } = await db()
    .from("daily_challenge_answers")
    .select("subject, question_id, student_answer, is_correct, active_ms")
    .eq("day", day)
    .eq("student_id", clerkId)
    .limit(2);
  if (error || !data) return [];
  type Row = Awaited<ReturnType<typeof challengeAnswersOf>>[number];
  return (data as Row[]).sort((a, b) =>
    a.subject === "reading" ? -1 : b.subject === "reading" ? 1 : 0
  );
}
