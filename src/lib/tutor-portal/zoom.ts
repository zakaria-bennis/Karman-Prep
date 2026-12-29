// A tutor's own Zoom account, connected once in Account (founder, 2026-11-30: each tutor keeps
// their own Zoom plan; Karman reads each session's transcript through the API to write statuses).
// Every call uses the tutor's own token (./links.ts accessFor), kept encrypted on the server and
// never sent to a browser. With no Zoom app registered, or the tutor not connected, every function
// here answers null and nothing is called.
//
// Karman's own Zoom account (Server-to-Server, src/lib/integrations/zoom/adapter.ts) is separate;
// this file speaks only for tutors' own accounts.
//
// Zoom endpoints used (https://developers.zoom.us/docs/api/; what is confirmed and what is not yet
// tried against a real account is listed in prototypes/portals/tutor-REPORT.md):
//   POST /users/me/meetings                 a meeting for a session (Start and Join)
//   PATCH /meetings/{id}                    its new time (scope meeting:update:meeting)
//   GET  /users/me, /users/me/settings      the set-up check
//   GET  /meetings/{id}/recordings          a session's own meeting's recording files
//   GET  /users/me/recordings?from&to       recordings by day, for sessions on a personal link
//   a recording file with file_type "TRANSCRIPT" is the audio transcript (.vtt, "Name: words")
import { giveUp } from "@/lib/integrations/outside";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { accessFor, linkReady } from "./links";
import { parseTranscript, transcriptText } from "./transcript";
import type { ZoomFacts } from "./zoom-setup";

const API = "https://api.zoom.us/v2";
const db = () => createAdminClient() as unknown as SupabaseClient;

async function get<T>(access: string, path: string): Promise<T | null> {
  const res = await fetch(`${API}${path}`, {
    signal: giveUp(),
    headers: { authorization: `Bearer ${access}` },
  });
  return res.ok ? ((await res.json()) as T) : null;
}

/** With Zoom connected: a meeting for one session, or one link for a weekly series, so Start and Join
 *  open it. */
export async function zoomMeeting(
  tutorUserId: string,
  session: { topic: string; start: string; minutes: number; weekly?: boolean }
): Promise<{ id: string; join: string; start: string } | null> {
  const access = await accessFor("zoom", tutorUserId);
  if (!access) return null;
  const res = await fetch(`${API}/users/me/meetings`, {
    signal: giveUp(),
    method: "POST",
    headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
    body: JSON.stringify({
      topic: session.topic,
      // 2: at its time; 3: a series with no fixed time, whose one link stays good for a year
      ...(session.weekly
        ? { type: 3 }
        : { type: 2, start_time: session.start, duration: session.minutes }),
      settings: { join_before_host: false, waiting_room: true, auto_recording: "cloud" },
    }),
  });
  if (!res.ok) return null;
  const m = (await res.json()) as { id: number; join_url: string; start_url: string };
  return { id: String(m.id), join: m.join_url, start: m.start_url };
}

/** A moved session's own meeting gets the new time in the tutor's Zoom. Its link stays the same, and opens the
 *  meeting whether this worked or not. */
export async function moveZoomMeeting(
  tutorUserId: string,
  joinUrl: string,
  to: { start: string; minutes: number }
): Promise<boolean> {
  const id = /\/j\/(\d{9,12})(?:\D|$)/.exec(joinUrl)?.[1];
  const access = id ? await accessFor("zoom", tutorUserId) : null;
  if (!access) return false;
  const res = await fetch(`${API}/meetings/${id}`, {
    signal: giveUp(),
    method: "PATCH",
    headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
    body: JSON.stringify({ start_time: to.start, duration: to.minutes }),
  });
  return res.ok;
}

type RecordingFile = { file_type?: string; download_url?: string; status?: string };
type Meeting = {
  id?: number | string;
  uuid?: string;
  start_time?: string;
  recording_files?: RecordingFile[];
};

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** What the set-up check reads: the plan, the recording settings, and whether a recent
 *  recording (the one-minute test) has its transcript. */
export async function zoomSetup(tutorUserId: string): Promise<ZoomFacts | null> {
  const access = await accessFor("zoom", tutorUserId);
  if (!access) return null;
  const now = Date.now();
  const [user, settings, recent] = await Promise.all([
    get<ZoomFacts["user"]>(access, "/users/me"),
    get<ZoomFacts["settings"]>(access, "/users/me/settings"),
    get<{ meetings?: Meeting[] }>(
      access,
      `/users/me/recordings?from=${day(now - 14 * 86_400_000)}&to=${day(now + 86_400_000)}`
    ),
  ]);
  const recentTranscript = recent
    ? (recent.meetings ?? []).some((m) =>
        (m.recording_files ?? []).some((f) => f.file_type === "TRANSCRIPT")
      )
    : null;
  return { user, settings, recentTranscript };
}

/** Whether a recording started inside a session's own time: from 15 minutes before it begins to
 *  10 minutes before it ends. Back to back sessions on one personal link never share a recording
 *  (the 4:00 recording starts before the 5:00 session's window opens). */
export function inWindow(recordingStart: string, session: { start: string; end: string }): boolean {
  const at = Date.parse(recordingStart);
  const from = Date.parse(session.start) - 15 * 60_000;
  const to = Date.parse(session.end) - 10 * 60_000;
  return !Number.isNaN(at) && at >= from && at <= Math.max(to, from);
}

/** The session's recording, for sessions held on a personal meeting link: the one inside its
 *  window, closest to its start. */
export function recordingFor(
  meetings: readonly Meeting[],
  session: { start: string; end: string }
): Meeting | null {
  const at = Date.parse(session.start);
  return (
    meetings
      .filter((m) => m.start_time && inWindow(m.start_time, session))
      .sort(
        (a, b) =>
          Math.abs(Date.parse(a.start_time!) - at) - Math.abs(Date.parse(b.start_time!) - at)
      )[0] ?? null
  );
}

/** The word-for-word transcript of a session's Zoom meeting, or null when there is none yet. */
export async function zoomTranscript(
  tutorUserId: string,
  session: { start: string; end: string; meetingId: string | null }
): Promise<{ text: string; meeting: string | null } | null> {
  const access = await accessFor("zoom", tutorUserId);
  if (!access) return null;
  let meeting: Meeting | null = null;
  if (session.meetingId)
    meeting = await get<Meeting>(
      access,
      `/meetings/${encodeURIComponent(session.meetingId)}/recordings`
    );
  if (!meeting) {
    const at = Date.parse(session.start);
    const list = await get<{ meetings?: Meeting[] }>(
      access,
      `/users/me/recordings?from=${day(at - 86_400_000)}&to=${day(at + 86_400_000)}`
    );
    meeting = recordingFor(list?.meetings ?? [], session);
  }
  const file = meeting?.recording_files?.find(
    (f) => f.file_type === "TRANSCRIPT" && f.download_url && f.status !== "processing"
  );
  if (!file?.download_url) return null;
  const res = await fetch(file.download_url, {
    signal: giveUp(30_000),
    headers: { authorization: `Bearer ${access}` },
  });
  if (!res.ok) return null;
  const text = transcriptText(parseTranscript(await res.text()));
  return text.length >= 20
    ? { text, meeting: meeting?.uuid ?? (meeting?.id ? String(meeting.id) : null) }
    : null;
}

/** Fetches a session's Zoom transcript and keeps it as the session's transcript (private to the
 *  tutor and admins), unless one from Zoom is already kept. Answers whether one is kept now. */
export async function pullZoomTranscript(
  tutorUserId: string,
  bookingId: string,
  booking: { studentId: string; start: string; end: string }
): Promise<boolean> {
  if (!linkReady("zoom")) return false;
  const d = db();
  const [{ data: have }, { data: b }] = await Promise.all([
    d
      .from("session_transcripts")
      .select("id")
      .eq("booking_id", bookingId)
      .eq("source", "zoom")
      .limit(1),
    d.from("bookings").select("zoom_meeting_id").eq("id", bookingId).maybeSingle(),
  ]);
  if ((have ?? []).length > 0) return true;
  const meetingId = (b as { zoom_meeting_id: string | null } | null)?.zoom_meeting_id ?? null;
  const got = await zoomTranscript(tutorUserId, {
    start: booking.start,
    end: booking.end,
    meetingId,
  }).catch(() => null);
  if (!got) return false;
  // one recording belongs to one session: the meeting is kept with the transcript, and a second
  // session claiming the same recording is refused by the unique index
  const { error } = await d.from("session_transcripts").insert({
    tutor_user_id: tutorUserId,
    student_user_id: booking.studentId,
    booking_id: bookingId,
    source: "zoom",
    zoom_meeting_uuid: got.meeting,
    body: got.text.slice(0, 200_000),
  });
  return !error;
}

/** The same for a class: its transcript belongs to the class (`cohort_id`), not to one student. */
export async function pullClassTranscript(
  tutorUserId: string,
  sessionId: string,
  held: { cohortId: string; start: string; end: string }
): Promise<boolean> {
  if (!linkReady("zoom")) return false;
  const d = db();
  const { data: have } = await d
    .from("session_transcripts")
    .select("id")
    .eq("session_id", sessionId)
    .eq("source", "zoom")
    .limit(1);
  if ((have ?? []).length > 0) return true;
  // found by its time, not its meeting: a weekly class is one meeting with many recordings
  const got = await zoomTranscript(tutorUserId, {
    start: held.start,
    end: held.end,
    meetingId: null,
  }).catch(() => null);
  if (!got) return false;
  const { error } = await d.from("session_transcripts").insert({
    tutor_user_id: tutorUserId,
    cohort_id: held.cohortId,
    session_id: sessionId,
    source: "zoom",
    zoom_meeting_uuid: got.meeting,
    body: got.text.slice(0, 200_000),
  });
  return !error;
}

type ClassRow = {
  id: string;
  cohort_id: string;
  scheduled_start: string;
  scheduled_end: string;
};

/** Zoom's webhook says a transcript is ready: find the tutor by their Zoom user id and the one
 *  session or class whose window the meeting started in, then pull the transcript. Answers what it
 *  was kept for, so a 1:1 session's status can be drafted, or null. */
export async function onTranscriptReady(event: {
  hostId: string;
  startTime: string;
}): Promise<{ tutorUserId: string; bookingId: string | null } | null> {
  const d = db();
  const { data: s } = await d
    .from("tutor_settings")
    .select("tutor_user_id")
    .eq("zoom_user_id", event.hostId)
    .maybeSingle();
  const tutorUserId = (s as { tutor_user_id: string } | null)?.tutor_user_id;
  const at = Date.parse(event.startTime);
  if (!tutorUserId || Number.isNaN(at)) return null;
  const [from, to] = [at - 60 * 60_000, at + 60 * 60_000].map((t) => new Date(t).toISOString());
  const [{ data }, { data: classes }] = await Promise.all([
    d
      .from("bookings")
      .select("id, student_id, scheduled_start, scheduled_end, status")
      .eq("tutor_id", tutorUserId)
      // a seat in a class is a booking too; the class itself is looked for beside it
      .is("cohort_id", null)
      .gte("scheduled_start", from)
      .lte("scheduled_start", to)
      .not("status", "in", "(cancelled,no_show)"),
    d
      .from("sessions")
      .select("id, cohort_id, scheduled_start, scheduled_end")
      .eq("tutor_id", tutorUserId)
      .not("cohort_id", "is", null)
      .gte("scheduled_start", from)
      .lte("scheduled_start", to)
      .neq("status", "cancelled"),
  ]);
  type Row = { id: string; student_id: string; scheduled_start: string; scheduled_end: string };
  const fits = (r: { scheduled_start: string; scheduled_end: string }) =>
    inWindow(event.startTime, { start: r.scheduled_start, end: r.scheduled_end });
  const rows = ((data ?? []) as Row[]).filter(fits);
  const held = ((classes ?? []) as ClassRow[]).filter(fits);
  // only a single match is trusted; two sessions both fitting means it can't be told apart
  if (rows.length + held.length !== 1) {
    if (rows.length + held.length > 1)
      console.warn(
        `[tutor-zoom] a transcript fits ${rows.length + held.length} sessions; none was chosen`
      );
    return null;
  }
  if (held.length) {
    const c = held[0];
    const kept = await pullClassTranscript(tutorUserId, c.id, {
      cohortId: c.cohort_id,
      start: c.scheduled_start,
      end: c.scheduled_end,
    });
    return kept ? { tutorUserId, bookingId: null } : null;
  }
  const row = rows[0];
  const kept = await pullZoomTranscript(tutorUserId, row.id, {
    studentId: row.student_id,
    start: row.scheduled_start,
    end: row.scheduled_end,
  });
  return kept ? { tutorUserId, bookingId: row.id } : null;
}
