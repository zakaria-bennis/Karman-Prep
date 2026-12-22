/*
 * Server only. How many times a student answered each question before a run: the coin repeat rule
 * (coins/earn.ts) pays less for a question answered before. Moved out of play-runs.ts (size limit).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** How many times the student answered each question before this run, or null when that could not be
 *  read (never "none": a repeat would be paid in full). `until`: only answers up to then, for a run
 *  paid after it finished. */
export async function answeredBefore(
  clerkId: string,
  runId: string,
  questionIds: readonly string[],
  until?: string
): Promise<Map<string, number> | null> {
  const out = new Map<string, number>();
  if (!questionIds.length) return out;
  // every earlier answer, a page at a time (one read stops at 1,000 rows: read-all.ts)
  const data = await readAll<{ question_id: string }>((from, to) => {
    const answers = db()
      .from("quiz_run_responses")
      .select("question_id, run_id, quiz_runs!inner(student_id)")
      .eq("quiz_runs.student_id", clerkId)
      .in("question_id", questionIds as string[])
      .neq("run_id", runId);
    return (until ? answers.lte("answered_at", until) : answers)
      .order("id", { ascending: true })
      .range(from, to);
  }).catch((e: unknown) => {
    console.error("[play] repeats not read", (e as Error)?.message);
    return null;
  });
  if (!data) return null;
  for (const r of data) out.set(r.question_id, (out.get(r.question_id) ?? 0) + 1);
  return out;
}
