// Which of a tutor's Zoom recordings are one session's. Rooms are used again and sessions run back to back, so a
// recording counts only when nothing else could claim it: a status with no transcript is better than one written
// from another student's words. Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type RecordingFile = {
  file_type?: string;
  download_url?: string;
  status?: string;
  recording_start?: string;
  recording_end?: string;
};
export type Meeting = {
  id?: number | string;
  uuid?: string;
  start_time?: string;
  /** In minutes. */
  duration?: number;
  recording_files?: RecordingFile[];
};

const MINUTE = 60_000;
/** A meeting left and started again goes on within this. */
const GAP = 5 * MINUTE;
/** A recording shorter than this may be a false start. */
const SHORT = 3 * MINUTE;

/** Whether a recording started inside a session's own time: from 15 minutes before it begins until 15
 *  minutes before it ends, which is when the next one's time opens. Back to back sessions on one personal
 *  link so never share a recording. A very short session still has its first five minutes. */
export function inWindow(recordingStart: string, session: { start: string; end: string }): boolean {
  const at = Date.parse(recordingStart);
  const start = Date.parse(session.start);
  const to = Math.max(Date.parse(session.end) - 15 * MINUTE, start + 5 * MINUTE);
  return !Number.isNaN(at) && at >= start - 15 * MINUTE && at < to;
}

/** Whether a recording starts nearer to this session than to any of the tutor's others: as near to two, it can't
 *  be told apart. All in ms. */
export const nearestTo = (recording: number, session: number, others: readonly number[]) =>
  others.every((o) => Math.abs(recording - o) > Math.abs(recording - session));

/** What else the tutor has around a session. */
export interface Beside {
  /** When their other sessions near it start, in ms. */
  others: readonly number[];
  /** Its Zoom meeting was made for it, and nothing else has ever used it. */
  alone: boolean;
}

const startOf = (m: Meeting) => Date.parse(m.start_time ?? "");
/** When it stopped; NaN when Zoom does not say. */
function endOf(m: Meeting): number {
  const ends = (m.recording_files ?? [])
    .map((f) => Date.parse(f.recording_end ?? ""))
    .filter((n) => !Number.isNaN(n));
  return ends.length ? Math.max(...ends) : startOf(m) + (m.duration ?? NaN) * MINUTE;
}

/** The recordings of a session, in order. In a room that is this session's alone, all inside its time, or the
 *  only one there is outside it. In any other, the one nearest its start (a false start gives way to the
 *  real one beside it), unless another session is as near, and each later one of the same room that goes on from
 *  it: begun minutes after the last ended, with no other session as near. */
export function recordingsFor(
  meetings: readonly Meeting[],
  session: { start: string; end: string; meetingId?: string | null },
  beside: Beside
): Meeting[] {
  const at = Date.parse(session.start);
  const far = (m: Meeting) => Math.abs(startOf(m) - at);
  const nearest = (m: Meeting) => nearestTo(startOf(m), at, beside.others);
  const alone = !!session.meetingId && beside.alone;
  const room = session.meetingId
    ? meetings.filter((m) => String(m.id) === session.meetingId)
    : meetings;
  const inside = room.filter((m) => m.start_time && inWindow(m.start_time, session));
  if (alone) {
    if (!inside.length) return room.length === 1 ? [room[0]] : [];
    return inside.sort((a, b) => startOf(a) - startOf(b));
  }
  const byNearness = inside.sort((a, b) => far(a) - far(b));
  const closest = byNearness[0];
  if (!closest || !nearest(closest)) return [];
  const long = (m: Meeting) => endOf(m) - startOf(m);
  const real =
    long(closest) < SHORT &&
    byNearness.find((m) => m.id && m.id === closest.id && long(m) >= SHORT && nearest(m));
  const first = real || closest;
  const parts = [first];
  const later = inside
    .filter((m) => m.id && m.id === first.id && startOf(m) > startOf(first))
    .sort((a, b) => startOf(a) - startOf(b));
  for (const next of later) {
    const gap = startOf(next) - endOf(parts.at(-1)!);
    // Zoom's minutes are rounded, so the next may seem to begin just before the last one's end
    if (!(gap >= -MINUTE && gap <= GAP) || !nearest(next)) break;
    parts.push(next);
  }
  return parts;
}

const HALF_DAY = 12 * 3_600_000;

/** The tutor's other sessions around this one (Karman's 1:1 sessions, classes, an outside tutor's own), and
 *  whether its room is its alone. Null when it could not be read: then nothing can be told apart. */
export async function besideSession(
  d: SupabaseClient,
  tutorUserId: string,
  session: { id: string; start: string; meetingId: string | null }
): Promise<Beside | null> {
  const at = Date.parse(session.start);
  const [from, to] = [at - HALF_DAY, at + HALF_DAY].map((t) => new Date(t).toISOString());
  const [bookings, classes, own] = await Promise.all([
    d
      .from("bookings")
      .select("id, starts:scheduled_start")
      .eq("tutor_id", tutorUserId)
      // a seat in a class is a booking too; the class is looked for itself
      .is("cohort_id", null)
      .neq("status", "cancelled")
      .gte("scheduled_start", from)
      .lte("scheduled_start", to),
    d
      .from("sessions")
      .select("id, starts:scheduled_start")
      .eq("tutor_id", tutorUserId)
      .not("cohort_id", "is", null)
      .neq("status", "cancelled")
      .gte("scheduled_start", from)
      .lte("scheduled_start", to),
    d
      .from("tutor_own_sessions")
      .select("id, starts:starts_at, student:student_user_id")
      .eq("tutor_user_id", tutorUserId)
      .is("canceled_at", null)
      .gte("starts_at", from)
      .lte("starts_at", to),
  ]);
  if (bookings.error || classes.error || own.error) return null;
  const but = (rows: unknown) => ((rows ?? []) as Near[]).filter((r) => r.id !== session.id);
  const theirs = await onTheCode(d, tutorUserId, but(own.data) as (Near & { student: string })[]);
  if (!theirs) return null;
  const others = [...but(bookings.data), ...but(classes.data), ...theirs];
  return {
    others: others.map((r) => Date.parse(r.starts)),
    alone: await roomIsIts(d, tutorUserId, session),
  };
}

type Near = { id: string; starts: string };

/** Those whose student was still on the tutor's code when they began. One who left before is on no one's Schedule
 *  (own_session_clash), and someone else may have the time now. Null when it could not be read. */
async function onTheCode<T extends Near & { student: string }>(
  d: SupabaseClient,
  tutorUserId: string,
  sessions: T[]
): Promise<T[] | null> {
  if (!sessions.length) return [];
  const { data, error } = await d
    .from("tutor_affiliate_redemptions")
    .select("student_user_id, removed_at, tutor_affiliates!inner(tutor_user_id)")
    .eq("tutor_affiliates.tutor_user_id", tutorUserId)
    .in("student_user_id", [...new Set(sessions.map((s) => s.student))]);
  if (error) return null;
  const links = (data ?? []) as unknown as { student_user_id: string; removed_at: string | null }[];
  return sessions.filter((s) =>
    links.some(
      (l) =>
        l.student_user_id === s.student &&
        (!l.removed_at || Date.parse(l.removed_at) > Date.parse(s.starts))
    )
  );
}

async function roomIsIts(
  d: SupabaseClient,
  tutorUserId: string,
  session: { id: string; meetingId: string | null }
): Promise<boolean> {
  if (!session.meetingId) return false;
  const [bookings, classes, own] = await Promise.all([
    // canceled ones too: the room may still have been used
    d.from("bookings").select("id").eq("zoom_meeting_id", session.meetingId).limit(2),
    d
      .from("sessions")
      .select("id")
      .eq("zoom_meeting_id", session.meetingId)
      .not("cohort_id", "is", null)
      .limit(1),
    d.from("tutor_settings").select("zoom_link").eq("tutor_user_id", tutorUserId).maybeSingle(),
  ]);
  if (bookings.error || classes.error || own.error) return false;
  // their personal room, which everyone gets
  const link = (own.data as { zoom_link: string | null } | null)?.zoom_link;
  return (
    ((bookings.data ?? []) as { id: string }[]).every((b) => b.id === session.id) &&
    (classes.data ?? []).length === 0 &&
    !link?.includes(session.meetingId)
  );
}
