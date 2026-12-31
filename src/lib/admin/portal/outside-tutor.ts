import "server-only";
// What deleting an outside tutor ends for their students (erase_staff): the founder reads it before the button.
import { adb } from "./db";
import type { EndsForStudents } from "./ends-words";

/** Null when it could not be read: that is said, and never shown as nobody. */
export async function endsForStudents(
  tutorId: string,
  now = new Date()
): Promise<EndsForStudents | null> {
  const db = adb();
  const head = { count: "exact" as const, head: true };
  const mine = await db.from("tutor_affiliates").select("id").eq("tutor_user_id", tutorId);
  if (mine.error) return null;
  const ids = ((mine.data ?? []) as { id: string }[]).map((a) => a.id);
  if (!ids.length) return { students: 0, sessions: 0 };
  const [students, sessions] = await Promise.all([
    db
      .from("tutor_affiliate_redemptions")
      .select("id", head)
      .in("affiliate_id", ids)
      .is("removed_at", null),
    db
      .from("tutor_own_sessions")
      .select("id", head)
      .eq("tutor_user_id", tutorId)
      .gt("starts_at", now.toISOString()),
  ]);
  if (students.error || sessions.error || students.count === null || sessions.count === null)
    return null;
  return { students: students.count, sessions: sessions.count };
}
