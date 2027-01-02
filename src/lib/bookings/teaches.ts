import "server-only";
/*
 * When a tutor teaches a class or a workshop: no one books or moves a Private session into that time. The tutor's
 * calendar knows only the sessions booked through it, so a family was offered the hour of a class.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { SESSION_MINUTES } from "./rules";

interface Taught {
  start: number;
  end: number;
}

/** The tutor's classes and workshops between two moments, without the ones called off. Throws when unread. */
export async function teachesBetween(
  db: SupabaseClient,
  tutorId: string,
  from: string,
  to: string
): Promise<Taught[]> {
  const [classes, workshops] = await Promise.all([
    db
      .from("sessions")
      .select("start:scheduled_start, end:scheduled_end")
      .eq("tutor_id", tutorId)
      .eq("status", "scheduled")
      .gt("scheduled_end", from)
      .lt("scheduled_start", to)
      .limit(1000),
    db
      .from("live_events")
      .select("start:starts_at, end:ends_at")
      .eq("host_user_id", tutorId)
      .is("cancelled_at", null)
      .gt("ends_at", from)
      .lt("starts_at", to)
      .limit(1000),
  ]);
  return [classes, workshops].flatMap(({ data, error }) => {
    if (error) throw new Error(`a tutor's classes were not read: ${error.message}`);
    return ((data ?? []) as unknown as { start: string; end: string }[]).map((r) => ({
      start: Date.parse(r.start),
      end: Date.parse(r.end),
    }));
  });
}

/** Whether a session that starts then runs into one of them. */
export const runsInto = (taught: readonly Taught[], start: number, minutes = SESSION_MINUTES) =>
  taught.some((t) => start < t.end && start + minutes * 60_000 > t.start);

/** Whether the tutor teaches a class or workshop during a session that starts then. Throws when unread. */
export async function teachesThen(
  db: SupabaseClient,
  tutorId: string,
  start: number,
  minutes = SESSION_MINUTES
): Promise<boolean> {
  const iso = (ms: number) => new Date(ms).toISOString();
  return (await teachesBetween(db, tutorId, iso(start), iso(start + minutes * 60_000))).length > 0;
}
