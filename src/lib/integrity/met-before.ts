// Server only. When a student first met each question, across every place an answer of theirs is
// kept, so knowing a question already met is never evidence (review, 2026-12-17). Every read pages
// to the end and fails closed (reads.ts): a lookup that fails or is cut would make a question look
// new, so it stops the check instead.
//
// Where a student's answers are kept, and what is read here:
//   quiz_run_responses        every practice set, Daily 10, Domain quiz, full test, diagnostic, time
//                             trial and homework run. Inside the 60 days the check reads them
//                             itself (firstMeetings, signals.ts); before them, here.
//   exam_responses            the full-length exams. The same split.
//   catalog_practice_responses   the older skill practice and its homework. Here, at any time.
//   question_responses        the older lesson quizzes. Here, at any time.
//   daily_challenge_answers   the daily challenge. Here, at any time.
// Not read: cohort_homework and tutor_homework hold assignments, not answers (the answers are in
// the tables above); learn_checkpoint_attempts holds scores without questions.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { chunks } from "@/lib/tutor-portal/paged";
import { pages } from "./reads";

type Row = { question_id: string; at: string };

/** The earliest time the student answered each of `ids` outside the window read, in ms. Answers in
 *  the runs and exams before `since`; in the other stores at any time. */
export async function firstMet(
  d: SupabaseClient,
  clerkId: string,
  ids: readonly string[],
  since: string
): Promise<Map<string, number>> {
  const first = new Map<string, number>();
  for (const part of chunks([...ids], 150)) {
    const found = await Promise.all([
      pages<Row>(
        (from, to) =>
          d
            .from("quiz_run_responses")
            .select("question_id, at:answered_at, quiz_runs!inner(student_id)")
            .eq("quiz_runs.student_id", clerkId)
            .lt("answered_at", since)
            .in("question_id", part)
            .order("id")
            .range(from, to),
        "earlier runs"
      ),
      pages<Row>(
        (from, to) =>
          d
            .from("exam_responses")
            .select("question_id, at:updated_at, exam_sittings!inner(student_id)")
            .eq("exam_sittings.student_id", clerkId)
            .lt("updated_at", since)
            .in("question_id", part)
            .order("sitting_id")
            .order("question_id")
            .range(from, to),
        "earlier exams"
      ),
      pages<Row>(
        (from, to) =>
          d
            .from("catalog_practice_responses")
            .select("question_id, at:answered_at, catalog_practice_sessions!inner(student_id)")
            .eq("catalog_practice_sessions.student_id", clerkId)
            .in("question_id", part)
            .order("id")
            .range(from, to),
        "skill practice"
      ),
      pages<Row>(
        (from, to) =>
          d
            .from("question_responses")
            .select("question_id, at:answered_at, quiz_attempts!inner(student_id)")
            .eq("quiz_attempts.student_id", clerkId)
            .in("question_id", part)
            .order("id")
            .range(from, to),
        "lesson quizzes"
      ),
      pages<Row>(
        (from, to) =>
          d
            .from("daily_challenge_answers")
            .select("question_id, at:answered_at")
            .eq("student_id", clerkId)
            .in("question_id", part)
            .order("day")
            .order("subject")
            .range(from, to),
        "daily challenges"
      ),
    ]);
    for (const r of found.flat()) {
      // a time that cannot be read counts as long ago: the question was met
      const at = Date.parse(r.at);
      const when = Number.isFinite(at) ? at : 0;
      if (when < (first.get(r.question_id) ?? Infinity)) first.set(r.question_id, when);
    }
  }
  return first;
}
