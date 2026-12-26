/*
 * How many answers were given each day in Central, across every place answers are saved: the quiz runs
 * (Daily 10, skill sets, Endless, reviews, time trials, quizzes), skill practice, full-length exams, the
 * daily challenge, and the retired lesson quizzes. The same sources the admin person page counts
 * (answeredBy, people.ts). The database counts them (answers_per_day, migration 20261223171000): with
 * thousands of students, fetching each answer to count it here took the page half a minute.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { REVENUE_TZ } from "@/lib/admin/money/time";

/** Answers by day ("2026-12-22") since `since` (ISO). A day with none is not in it. Null when it could not
 *  be counted: unknown is never shown as zero. */
export async function answersPerDay(
  db: SupabaseClient,
  since: string
): Promise<Map<string, number> | null> {
  const { data, error } = await db.rpc("answers_per_day", { p_since: since, p_zone: REVENUE_TZ });
  if (error) {
    console.error("[admin] answers per day since", since, "not counted:", error.message);
    return null;
  }
  return new Map(
    ((data ?? []) as { day: string; answers: number }[]).map((r) => [r.day, Number(r.answers)])
  );
}
