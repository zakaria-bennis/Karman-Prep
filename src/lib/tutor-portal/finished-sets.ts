// Every skill set these students finished, by which homework on a skill ticks itself off
// (homework-done.ts). A page at a time: a read of the first few hundred, in no order, once left a
// finished set out, and its homework stayed open.
import type { SupabaseClient } from "@supabase/supabase-js";
import { pagesOf } from "./paged";

export type FinishedSet = {
  student_id: string;
  scope: string | null;
  completed_at: string | null;
};

export const finishedSets = (db: SupabaseClient, clerkIds: readonly string[]) =>
  pagesOf<FinishedSet>(clerkIds, (some, from, to) =>
    db
      .from("quiz_runs")
      .select("student_id, scope, completed_at")
      .in("student_id", some)
      .like("scope", "set72:%")
      .not("completed_at", "is", null)
      .order("id")
      .range(from, to)
  );
