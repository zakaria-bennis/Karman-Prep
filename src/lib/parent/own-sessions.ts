import "server-only";
// What a child has with an outside tutor (the Tutor affiliate plan), for their parent: the day, the time and the
// tutor's name. Never the way in: only the student joins (founder, 2026-12-31).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionView } from "./view";

const DAY = 86_400_000;
const NO_LINK = { joinUrl: null };

/** The sessions with the tutor whose code the child is on now: thirteen weeks back, and every one ahead. Throws when
 *  they cannot be read. */
export async function ownSessionsFor(
  db: SupabaseClient,
  studentUserId: string,
  now: Date
): Promise<SessionView[]> {
  const on = await db
    .from("tutor_affiliate_redemptions")
    .select("tutor_affiliates(tutor_user_id)")
    .eq("student_user_id", studentUserId)
    .is("removed_at", null)
    .maybeSingle();
  if (on.error) throw on.error;
  const tutorId = (on.data as { tutor_affiliates: { tutor_user_id: string } | null } | null)
    ?.tutor_affiliates?.tutor_user_id;
  if (!tutorId) return [];
  const [sessions, tutor] = await Promise.all([
    db
      .from("tutor_own_sessions")
      .select("id, starts_at, minutes, no_show_at")
      .eq("student_user_id", studentUserId)
      .eq("tutor_user_id", tutorId)
      .is("canceled_at", null)
      .gte("starts_at", new Date(now.getTime() - 91 * DAY).toISOString())
      .order("starts_at")
      .limit(1000),
    db.from("users").select("first_name").eq("id", tutorId).maybeSingle(),
  ]);
  if (sessions.error) throw sessions.error;
  return (
    (sessions.data ?? []) as {
      id: string;
      starts_at: string;
      minutes: number;
      no_show_at: string | null;
    }[]
  ).map((s) => {
    const endsAt = new Date(Date.parse(s.starts_at) + s.minutes * 60_000).toISOString();
    return {
      id: s.id,
      kind: "1:1",
      own: true,
      startsAt: s.starts_at,
      endsAt,
      with: tutor.data?.first_name ?? null,
      status: s.no_show_at ? "no_show" : endsAt < now.toISOString() ? "completed" : "scheduled",
      ...NO_LINK,
    };
  });
}
