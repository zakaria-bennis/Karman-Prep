/*
 * Whether today's Daily 10 is finished (founder, 2026-11-08: Today's main button starts the
 * Daily 10 until it's done for the day, then the next assignment leads).
 *
 * The quiz flows (claude/overnight-quiz-7856ae) save each Daily 10 as a `quiz_runs` row with
 * kind 'daily-ten' and run_key 'daily-ten:<YYYY-MM-DD>', the Central day (daily-ten/day.ts). The table is
 * read when it exists; before that merge, the Daily 10 simply counts as not done.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { dayKey } from "./streak";

type Finished = { run_key: string; completed_at: string };

/** The days of these finished Daily 10s, newest first. Pure. */
export function daysOfDailyTens(runs: readonly Finished[]): string[] {
  const days = new Set<string>();
  for (const r of runs) {
    const fromKey = /^daily-ten:(\d{4}-\d{2}-\d{2})$/.exec(r.run_key)?.[1];
    days.add(fromKey ?? dayKey(r.completed_at));
  }
  return [...days].sort().reverse();
}

/** The most Daily 10s that are looked back on. */
export const DAILY_TENS_MOST = 400;

/** The days (YYYY-MM-DD) with a finished Daily 10, newest first. Throws when they cannot be read: that is
 *  never "none", which a guarantee would be refused on. */
export async function dailyTenDays(clerkId: string): Promise<string[]> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const { data, error } = await db
    .from("quiz_runs")
    .select("run_key, completed_at")
    .eq("student_id", clerkId)
    .eq("kind", "daily-ten")
    .not("completed_at", "is", null)
    .order("started_at", { ascending: false })
    .limit(DAILY_TENS_MOST);
  if (error) throw new Error(error.message);
  return daysOfDailyTens((data ?? []) as Finished[]);
}

export function doneToday(days: readonly string[], nowMs = Date.now()): boolean {
  return days.includes(dayKey(nowMs));
}
