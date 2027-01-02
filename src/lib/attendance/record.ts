import "server-only";
/*
 * Keeps what Zoom says of who is in the room of a session, a class or a workshop (the webhook at api/webhooks/zoom).
 * Only times are kept, never a name. Nothing is decided here: that waits until the session is over (./decide.ts), so a room opened
 * early to try it, or closed and opened again, changes nothing by itself.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ZoomMeetingObject } from "@/lib/integrations/zoom/types";
import { createAdminClient } from "@/lib/supabase/server";
import type { Visit } from "./rules";
import {
  AROUND_MS,
  DAY_MS,
  guestElsewhere,
  meetsIn,
  membersOf,
  tutorsOfRoom,
  type Meet,
} from "./in-room";
import { personOf, type Person } from "./who";

const db = () => createAdminClient() as unknown as SupabaseClient;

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
  if (!/^\d+$/.test(String(room.id))) return 0;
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
  const owners = await tutorsOfRoom(d, room);
  const [{ around, later }, meets] = await Promise.all([
    inTutorsRoom(d, owners, at),
    meetsIn(d, String(room.id), owners, at),
  ]);
  const rows = [...near, ...around];
  const here = rows.length + meets.around.length;
  if (!here && !later.length && !meets.later.length) return 0;
  const closed = event === "meeting.ended";
  if (!closed && !p) return 0;

  const visit = (booking_id: string, who: Visit["who"]) => ({
    booking_id,
    who,
    what,
    at: new Date(at).toISOString(),
  });
  const inRoom = (m: Meet, who: "person" | "other" | "room", user_id: string | null = null) => ({
    session_id: m.kind === "class" ? m.id : null,
    event_id: m.kind === "workshop" ? m.id : null,
    who,
    user_id,
    what,
    at: new Date(at).toISOString(),
  });
  const visits: ReturnType<typeof visit>[] = [];
  const rooms: ReturnType<typeof inRoom>[] = [];
  if (closed) {
    visits.push(...[...rows, ...later].map((r) => visit(r.id, "room")));
    rooms.push(...[...meets.around, ...meets.later].map((m) => inRoom(m, "room")));
  } else {
    const people = await peopleOf(d, here ? rows : later, here ? meets.around : meets.later);
    // in a class too a first name alone will do, when only one there has it
    const known = personOf(p!, people, meets.around.length > 0 || oneAtATime(rows))?.id ?? null;
    const who =
      known ??
      (meets.around.length
        ? await guestElsewhere(
            d,
            p!,
            meets.around.filter((m) => m.kind === "workshop").map((m) => m.id)
          )
        : null);
    // one student's coming says nothing of the others in a class; the tutor's, and a stranger's, is everyone's
    for (const r of rows)
      if (!known) visits.push(visit(r.id, "other"));
      else if (known === r.tutor_id) visits.push(visit(r.id, "tutor"));
      else if (known === r.student_id) visits.push(visit(r.id, "student"));
    for (const r of later) if (known && known === r.tutor_id) visits.push(visit(r.id, "tutor"));
    rooms.push(...meets.around.map((m) => inRoom(m, who ? "person" : "other", who)));
    for (const m of meets.later) if (who && who === m.tutorId) rooms.push(inRoom(m, "person", who));
  }
  if (visits.length) {
    const { error: unkept } = await d
      .from("session_visits")
      .upsert(visits, { onConflict: "booking_id,who,what,at", ignoreDuplicates: true });
    if (unkept) throw unkept;
  }
  if (rooms.length) {
    const { error: unkept } = await d.from("room_visits").upsert(rooms, {
      onConflict: "session_id,event_id,who,user_id,what,at",
      ignoreDuplicates: true,
    });
    if (unkept) throw unkept;
  }
  return visits.length || rooms.length ? here : 0;
}

/** A tutor's own room, which every session of theirs with no meeting of its own is held in (tutor-portal/start.ts).
 *  They may stay in it from one session to the next, so their coming and going counts for the ones later that day
 *  too; anyone else's only `around` its time. */
async function inTutorsRoom(
  d: SupabaseClient,
  tutors: readonly string[],
  at: number
): Promise<{ around: Row[]; later: Row[] }> {
  if (!tutors.length) return { around: [], later: [] };
  const { data, error: unread } = await d
    .from("bookings")
    .select("id, student_id, tutor_id, scheduled_start, scheduled_end")
    .in("tutor_id", [...tutors])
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

async function peopleOf(
  d: SupabaseClient,
  rows: readonly Row[],
  meets: readonly Meet[]
): Promise<Person[]> {
  const classes = meets.filter((m) => m.kind === "class");
  const members = classes.length ? [...(await membersOf(d, classes)).values()].flat() : [];
  const tutors = [
    ...new Set(
      [...rows, ...meets.map((m) => ({ tutor_id: m.tutorId }))].flatMap((r) => r.tutor_id ?? [])
    ),
  ];
  const [users, zooms] = await Promise.all([
    d
      .from("users")
      .select("id, email, first_name, last_name")
      .in("id", [...new Set([...rows.map((r) => r.student_id), ...members, ...tutors])]),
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
