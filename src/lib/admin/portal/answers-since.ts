/*
 * When every answer since a moment was given, across every place answers are saved: the quiz runs
 * (Daily 10, skill sets, Endless, reviews, time trials, quizzes), skill practice, full-length exams,
 * the daily challenge, and the retired lesson quizzes. The same sources the admin person page counts
 * (answeredBy, people.ts). The admin Growth pane once read only the retired lesson quizzes, a single
 * read cut at 1,000 rows, so its "Answers" showed about none (data audit, 2026-12-04). Every row, a
 * page at a time. A source that cannot be read, or holds more than 200,000 answers in the window,
 * makes the whole answer unknown (null, logged), never a smaller count shown as if complete.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll } from "@/lib/db/read-all";

type Page<T> = (
  from: number,
  to: number
) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

const times = <T>(page: Page<T>, at: (r: T) => string | null) =>
  readAll<T>(page, 200_000).then((rows) => rows.map(at).filter((t): t is string => !!t));

/** Every answer's time since `since` (ISO), in no particular order; null when any source could not
 *  be read in full. */
export async function answerTimesSince(
  db: SupabaseClient,
  since: string
): Promise<string[] | null> {
  const lists = await Promise.all([
    times<{ answered_at: string }>(
      (from, to) =>
        db
          .from("quiz_run_responses")
          .select("answered_at")
          .gte("answered_at", since)
          // a time trial keeps its unanswered questions as blank rows: not answers
          .neq("student_answer", "")
          .order("id")
          .range(from, to),
      (r) => r.answered_at
    ),
    times<{ answered_at: string }>(
      (from, to) =>
        db
          .from("catalog_practice_responses")
          .select("answered_at")
          .gte("answered_at", since)
          .order("id")
          .range(from, to),
      (r) => r.answered_at
    ),
    times<{ updated_at: string }>(
      (from, to) =>
        db
          .from("exam_responses")
          .select("updated_at")
          .gte("updated_at", since)
          .not("answer", "is", null)
          .order("sitting_id")
          .order("question_id")
          .range(from, to),
      (r) => r.updated_at
    ),
    times<{ answered_at: string }>(
      (from, to) =>
        db
          .from("daily_challenge_answers")
          .select("answered_at")
          .gte("answered_at", since)
          .order("day")
          .order("subject")
          .order("student_id")
          .range(from, to),
      (r) => r.answered_at
    ),
    times<{ answered_at: string }>(
      (from, to) =>
        db
          .from("question_responses")
          .select("answered_at")
          .gte("answered_at", since)
          .order("id")
          .range(from, to),
      (r) => r.answered_at
    ),
  ]).catch((e: unknown) => {
    console.error("[admin] answers since", since, "not read in full:", (e as Error).message);
    return null;
  });
  return lists && lists.flat();
}
