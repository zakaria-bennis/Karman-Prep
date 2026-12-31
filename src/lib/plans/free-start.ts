// Server only. The day a student's Free questions count from: when their school's time ended, for one who
// sat in its class then (founder, 2026-12-30), or when a school or a tutor took them off (2026-12-31). Everyone
// else's count from their first. Given once, by the database (free_questions_from, 20261231220000_removed_fresh_free.sql).
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

/** Postgres and PostgREST for "no such function": the migration is not in yet. */
const NOT_THERE = ["42883", "PGRST202"];

/** The moment, or null: every question they ever answered counts. */
export async function freeQuestionsFrom(
  userId: string,
  db: SupabaseClient = createAdminClient() as unknown as SupabaseClient
): Promise<string | null> {
  const { data, error } = await db.rpc("free_questions_from", { p_user_id: userId });
  if (!error) return typeof data === "string" ? data : null;
  if (NOT_THERE.includes(error.code)) return null;
  // never taken for "none": a student would lose the questions they still have
  throw new Error("Free's questions could not be counted");
}
