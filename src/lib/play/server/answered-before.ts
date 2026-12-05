/*
 * Server only. How many times a student answered each question before a run: the coin repeat rule
 * (coins/earn.ts) pays less for a question answered before. Moved out of play-runs.ts (size limit).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** How many times the student answered each question before this run. */
export async function answeredBefore(
  clerkId: string,
  runId: string,
  questionIds: readonly string[]
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!questionIds.length) return out;
  // every earlier answer, a page at a time (one read stops at 1,000 rows: read-all.ts)
  const data = await readAll<{ question_id: string }>((from, to) =>
    db()
      .from("quiz_run_responses")
      .select("question_id, run_id, quiz_runs!inner(student_id)")
      .eq("quiz_runs.student_id", clerkId)
      .in("question_id", questionIds as string[])
      .neq("run_id", runId)
      .order("id", { ascending: true })
      .range(from, to)
  ).catch(() => [] as { question_id: string }[]);
  for (const r of data) out.set(r.question_id, (out.get(r.question_id) ?? 0) + 1);
  return out;
}
