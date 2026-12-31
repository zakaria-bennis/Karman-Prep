import "server-only";
/* The finished runs that moved a skill's level (moves.ts), every one of them, newest first. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll } from "@/lib/db/read-all";
import type { MoveRun } from "./moves";

/** Only these save a level (src/lib/play/server/plan-play.ts). */
const KINDS = ["practice-set", "domain-quiz", "daily-ten"];

export const readMoves = (db: SupabaseClient, clerkId: string): Promise<MoveRun[]> =>
  readAll<MoveRun>((from, to) =>
    db
      .from("quiz_runs")
      .select("completed_at, level:result->play->level, moves:result->play->moves")
      .eq("student_id", clerkId)
      .in("kind", KINDS)
      .not("completed_at", "is", null)
      .order("completed_at", { ascending: false })
      .order("id")
      .range(from, to)
      // the two JSON fields are the shape moves.ts reads
      .overrideTypes<MoveRun[], { merge: false }>()
  );
