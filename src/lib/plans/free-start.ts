// Server only. The day a student's Free questions count from: when their school's time ended, for one who
// sat in its class then (founder, 2026-12-30: new questions each time a school's time ends), or, once, when a school or
// a tutor took them off (2026-12-31). Everyone else's count from their first. Kept by the database (free_start,
// 20261231233000_school_new_questions.sql).
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

/** Postgres and PostgREST for "no such function": the migration is not in yet. */
const NOT_THERE = ["42883", "PGRST202"];

/** The moment, and whether it is a school's end, which has a number of questions of its own (SCHOOL_PLAN.newQuestions). */
export interface FreeStart {
  from: string;
  ended: boolean;
}

/** Null: every question they ever answered counts. */
export async function freeStartOf(
  userId: string,
  db: SupabaseClient = createAdminClient() as unknown as SupabaseClient
): Promise<FreeStart | null> {
  const { data, error } = await db.rpc("free_start", { p_user_id: userId });
  if (!error) return (data as FreeStart | null) ?? null;
  if (NOT_THERE.includes(error.code)) return null;
  // never taken for "none": a student would lose the questions they still have
  throw new Error("Free's questions could not be counted");
}
