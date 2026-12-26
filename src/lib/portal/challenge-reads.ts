/*
 * Server only. The one read the characters' challenges add to the portal (challenge-counts.ts): the student's own quiz
 * runs, a short row each. Their answers are the ones the portal has already read. Asked for on the student's own portal
 * only, and no longer once the characters it can unlock are theirs.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChallengeRun } from "./challenge-counts";
import { everyRow } from "./safe-reads";

/** Clover, Maple, Sable, Pebble and Cinder. */
const FACES = ["rabbit", "deer", "lynx", "otter", "tiger"];

export async function readChallengeRuns(
  db: SupabaseClient,
  clerkId: string,
  unlocked: readonly string[]
): Promise<ChallengeRun[]> {
  if (FACES.every((face) => unlocked.includes(face))) return [];
  return everyRow<ChallengeRun>((from, to) =>
    db
      .from("quiz_runs")
      .select("id, kind, scope, run_key, completed_at, right:result->right, total:result->total")
      .eq("student_id", clerkId)
      .in("kind", ["daily-ten", "time-trial", "practice-set"])
      .order("id", { ascending: true })
      .range(from, to)
  );
}
