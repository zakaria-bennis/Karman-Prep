import "server-only";
/*
 * Keeps what Zoom says of who is in a session's room (the webhook at api/webhooks/zoom). Only times are kept,
 * never a name. Nothing is decided here: that waits until the session is over (./decide.ts), so a room opened
 * early to try it, or closed and opened again, changes nothing by itself.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ZoomMeetingObject } from "@/lib/integrations/zoom/types";
import { createAdminClient } from "@/lib/supabase/server";
import type { Visit } from "./rules";
import { personOf, type Person } from "./who";

const db = () => createAdminClient() as unknown as SupabaseClient;
/** A room can be used again another day, so a message counts for the sessions around its own time only. */
const AROUND_MS = 60 * 60_000;
const DAY_MS = 12 * 60 * 60_000;

const WHAT: Record<string, Visit["what"]> = {
  "meeting.participant_joined": "in",
  "meeting.participant_left": "out",
  "meeting.participant_joined_waiting_room": "wait",
  "meeting.participant_jbh_waiting": "wait",
  "meeting.ended": "out",
};
export const readsEvent = (event: string): boolean => event in WHAT;

type Row = {
  id: string;
  student_id: string;
  tutor_id: string;
  scheduled_start: string;
  scheduled_end: string;
};
type User = {
  id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
};

/** Answers how many sessions the message was about. Throws when it could not be kept, so Zoom sends it again. */
export async function keepVisit(
  event: string,
  room: ZoomMeetingObject,
  sentAt: number
): Promise<number> {
  const what = WHAT[event];
  if (!what) return 0;
  const p = room.participant;
  const said =
    event === "meeting.ended"
      ? room.end_time
      : what === "out"
        ? p?.leave_time
        : (p?.join_time ?? p?.date_time);
  const at = Date.parse(said ?? "") || sentAt;
  const d = db();
  const { data, error } = await d
    .from("bookings")
    .select("id, student_id, tutor_id, scheduled_start, scheduled_end")
    .eq("zoom_meeting_id", String(room.id))
    .neq("status", "cancelled")
    .lte("scheduled_start", new Date(at + AROUND_MS).toISOString())
    .gte("scheduled_end", new Date(at - AROUND_MS).toISOString());
  if (error) throw error;
  const near = (data ?? []) as Row[];
  const { around, later } = await inTutorsRoom(d, String(room.id), at);
  const rows = [...near, ...around];
  if (!rows.length && !later.length) return 0;
  if (event !== "meeting.ended" && !p) return 0;

  const visit = (booking_id: string, who: Visit["who"]) => ({
    booking_id,
    who,
    what,
    at: new Date(at).toISOString(),
  });
  const visits: ReturnType<typeof visit>[] = [];
  if (event === "meeting.ended")
    visits.push(...[...rows, ...later].map((r) => visit(r.id, "room")));
  else {
    const people = await peopleOf(d, rows.length ? rows : later);
    const who = personOf(p!, people, oneAtATime(rows));
    // one student's coming says nothing of the others in a class; the tutor's, and a stranger's, is everyone's
    for (const r of rows)
      if (!who) visits.push(visit(r.id, "other"));
      else if (who.id === r.tutor_id) visits.push(visit(r.id, "tutor"));
      else if (who.id === r.student_id) visits.push(visit(r.id, "student"));
    for (const r of later) if (who?.id === r.tutor_id) visits.push(visit(r.id, "tutor"));
  }
  if (!visits.length) return 0;
  const { error: unkept } = await d
    .from("session_visits")
    .upsert(visits, { onConflict: "booking_id,who,what,at", ignoreDuplicates: true });
  if (unkept) throw unkept;
  return rows.length;
}

/** A tutor's own room, which every session of theirs with no meeting of its own is held in (tutor-portal/start.ts).
 *  They may stay in it from one session to the next, so their coming and going counts for the ones later that day
 *  too; anyone else's only `around` its time. */
async function inTutorsRoom(
  d: SupabaseClient,
  room: string,
  at: number
): Promise<{ around: Row[]; later: Row[] }> {
  const { data: links, error } = await d
    .from("tutor_settings")
    .select("tutor_user_id, zoom_link")
    .ilike("zoom_link", `%/${room}%`);
  if (error) throw error;
  const tutors = ((links ?? []) as { tutor_user_id: string; zoom_link: string }[])
    .filter((l) => l.zoom_link.split(/[/?#]/).includes(room))
    .map((l) => l.tutor_user_id);
  if (!tutors.length) return { around: [], later: [] };
  const { data, error: unread } = await d
    .from("bookings")
    .select("id, student_id, tutor_id, scheduled_start, scheduled_end")
    .in("tutor_id", tutors)
    .is("cohort_id", null)
    .is("zoom_meeting_id", null)
    .is("zoom_join_url", null)
    .neq("status", "cancelled")
    .lte("scheduled_start", new Date(at + DAY_MS).toISOString())
    .gte("scheduled_end", new Date(at - AROUND_MS).toISOString());
  if (unread) throw unread;
  const rows = (data ?? []) as Row[];
  const soon = (r: Row) => Date.parse(r.scheduled_start) <= at + AROUND_MS;
  return { around: rows.filter(soon), later: rows.filter((r) => !soon(r)) };
}

/** Never two students there at once, as in a class: one after the other, a first name alone still tells them
 *  apart. */
const oneAtATime = (rows: readonly Row[]) =>
  !rows.some((a) =>
    rows.some(
      (b) =>
        a.student_id !== b.student_id &&
        Date.parse(a.scheduled_start) < Date.parse(b.scheduled_end) &&
        Date.parse(b.scheduled_start) < Date.parse(a.scheduled_end)
    )
  );

async function peopleOf(d: SupabaseClient, rows: readonly Row[]): Promise<Person[]> {
  const tutors = [...new Set(rows.map((r) => r.tutor_id))];
  const [users, zooms] = await Promise.all([
    d
      .from("users")
      .select("id, email, first_name, last_name")
      .in("id", [...new Set([...rows.map((r) => r.student_id), ...tutors])]),
    d
      .from("tutor_settings")
      .select("tutor_user_id, zoom_user_id, zoom_account_email")
      .in("tutor_user_id", tutors),
  ]);
  if (users.error) throw users.error;
  if (zooms.error) throw zooms.error;
  type Zoom = {
    tutor_user_id: string;
    zoom_user_id: string | null;
    zoom_account_email: string | null;
  };
  const own = new Map(((zooms.data ?? []) as Zoom[]).map((z) => [z.tutor_user_id, z]));
  return ((users.data ?? []) as User[]).map((u) => ({
    ...u,
    emails: [u.email, own.get(u.id)?.zoom_account_email ?? null],
    zoomId: own.get(u.id)?.zoom_user_id,
  }));
}
