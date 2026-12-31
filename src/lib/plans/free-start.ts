// Server only. The day a student's Free questions count from: when their school's time ended, for one who
// sat in its class then (founder, 2026-12-30), or when a school or a tutor took them off (2026-12-31). Everyone
// else's count from their first. Given once, by the database (free_questions_from, 20261231220000_removed_fresh_free.sql).
import type { SupabaseClient } from "@supabase/supabase-js";
import { ENDING_SEEN, endingToSay, type SchoolEnding } from "@/lib/school/ending";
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

/** Of these accounts, the ones Free's questions have started over for already: it is given once, for good, so
 *  the next time a school's time ends brings them no new ones. */
export async function hadFreshStart(
  userIds: readonly string[],
  db: Pick<SupabaseClient, "from"> = createAdminClient() as unknown as SupabaseClient
): Promise<Set<string>> {
  const had = new Set<string>();
  for (let i = 0; i < userIds.length; i += 100) {
    const { data, error } = await db
      .from("plan_grants")
      .select("user_id")
      .in("user_id", userIds.slice(i, i + 100))
      .not("fresh_free_at", "is", null);
    if (error) throw new Error(`fresh starts: ${error.message}`);
    for (const r of (data ?? []) as { user_id: string }[]) had.add(r.user_id);
  }
  return had;
}

/** The word a student gets before their school's time ends (endingToSay), with whether new questions come after it.
 *  Unread, it promises none. */
export async function endingFor(
  student: { clerkId: string; schoolEnds?: string },
  today: string,
  prefs: Record<string, unknown> | null | undefined
): Promise<SchoolEnding | null> {
  const ending = endingToSay(student.schoolEnds ?? null, today, prefs?.[ENDING_SEEN]);
  if (!ending) return null;
  const had = await hadFreshStart([student.clerkId]).catch(() => null);
  return { ...ending, fresh: !!had && !had.has(student.clerkId) };
}
