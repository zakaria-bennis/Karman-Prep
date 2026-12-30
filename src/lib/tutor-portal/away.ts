// Students a tutor has marked as away (founder, 2026-12-30): kept with the tutor's other choices for them, in
// tutor_student_prefs. While they are away nothing says they are slipping (rules.ts, slipOf). Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** The day each of this tutor's students is back (YYYY-MM-DD), passed or not. Read apart from the rest: when
 *  it cannot be read nobody is away, and the page still opens. */
export async function awayOf(tutorUserId: string): Promise<Map<string, string>> {
  const { data, error } = await db()
    .from("tutor_student_prefs")
    .select("student_user_id, away_until")
    .eq("tutor_user_id", tutorUserId)
    .not("away_until", "is", null)
    .limit(1000);
  if (error) console.error("[tutor portal] who is away was not read:", error.message);
  return new Map(
    ((data ?? []) as { student_user_id: string; away_until: string }[]).map((r) => [
      r.student_user_id,
      r.away_until,
    ])
  );
}

/** Marks a student as away until a day; today or before says they are back. False when it was not saved. */
export async function setAway(
  tutorUserId: string,
  studentUserId: string,
  until: string
): Promise<boolean> {
  const { error } = await db().from("tutor_student_prefs").upsert(
    {
      tutor_user_id: tutorUserId,
      student_user_id: studentUserId,
      away_until: until,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tutor_user_id,student_user_id" }
  );
  if (error) console.error("[tutor portal] a student was not marked as away:", error.message);
  return !error;
}
