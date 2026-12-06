/*
 * Server only. Changing a finished run's result when more than one writer may touch it (a Second
 * chance, the unpaid-coins payer): each write matches the `rev` it read and bumps it, so a write that
 * lost the race changes nothing and starts again from a fresh read (coin follow-ups, 2026-12-05).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { RunResult } from "@/lib/assembler/run-types";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** Tries before giving up (each one lost a race to another writer). */
const TRIES = 4;

/** Applies `change` to the run's result as it is now and saves it, again from a fresh read if
 *  another writer got there first. `change` returns null for nothing to write. The saved result, or null when nothing was written. Throws when the row cannot be read or written. */
export async function changeRunResult(
  runId: string,
  clerkId: string,
  change: (result: RunResult) => RunResult | null
): Promise<RunResult | null> {
  for (let i = 0; i < TRIES; i++) {
    const { data, error } = await db()
      .from("quiz_runs")
      .select("result, completed_at")
      .eq("id", runId)
      .eq("student_id", clerkId)
      .maybeSingle();
    if (error) throw new Error("Run could not be read");
    const row = data as { result: RunResult | null; completed_at: string | null } | null;
    // a finished run's result only: an open run's holds a finish's claim (finish-claim.ts)
    const now = row?.completed_at ? row.result : null;
    if (!now) return null;
    const changed = change(now);
    if (!changed) return null;
    const next: RunResult = { ...changed, rev: (now.rev ?? 0) + 1 };
    const write = db()
      .from("quiz_runs")
      .update({ result: next })
      .eq("id", runId)
      .eq("student_id", clerkId);
    // `->>` reads a missing rev and a JSON null alike as null (`->` would miss the JSON null: checked
    // on PostgREST, 2026-12-05)
    const guarded =
      now.rev == null ? write.is("result->>rev", null) : write.eq("result->>rev", String(now.rev));
    const { data: saved, error: saveError } = await guarded.select("id");
    if (saveError) throw new Error("Run could not be saved");
    if (saved?.length) return next;
  }
  throw new Error("Run changed while saving");
}
