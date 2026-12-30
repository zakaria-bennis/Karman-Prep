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
//   GET  /users/me/recordings?from&to       recordings by day, each with its files
//   GET  /meetings/{id}/recordings          a session's own meeting, held on another day than booked
//   a recording file with file_type "TRANSCRIPT" is the audio transcript (.vtt, "Name: words")
import { giveUp } from "@/lib/integrations/outside";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { accessFor, linkReady, ZOOM_UNCHECKED } from "./links";
import { parseTranscript, transcriptText } from "./transcript";
import { besideSession, inWindow, recordingsFor, type Meeting } from "./zoom-parts";

const API = "https://api.zoom.us/v2";
const db = () => createAdminClient() as unknown as SupabaseClient;

async function get<T>(access: string, path: string): Promise<T | null> {
  const res = await fetch(`${API}${path}`, {
    signal: giveUp(),
    headers: { authorization: `Bearer ${access}` },
  });
  // a refusal is written down: without this a transcript that never came left no trace
  if (!res.ok) console.error(`[tutor-zoom] Zoom answered ${res.status} to ${path.split("?")[0]}`);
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

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A recording with no transcript this long after its session is not waited for any more. */
const LATE_MS = 6 * 3_600_000;

const transcriptsOf = (m: Meeting) =>
  (m.recording_files ?? [])
    .filter((f) => f.file_type === "TRANSCRIPT" && f.download_url && f.status !== "processing")
    .sort((a, b) => (a.recording_start ?? "").localeCompare(b.recording_start ?? ""));

/** The word-for-word transcript of a session's Zoom meeting, every part of it and the recordings they came from,
 *  or null: the session is still going on, a part has no transcript yet, or it can't be told which recording is
 *  this session's (./zoom-parts.ts). */
export async function zoomTranscript(
  tutorUserId: string,
  session: { id: string; start: string; end: string; meetingId: string | null }
): Promise<{ text: string; recordings: string[] } | null> {
  const over = Date.now() - Date.parse(session.end);
  if (over < 0) return null;
  const access = await accessFor("zoom", tutorUserId);
  if (!access) return null;
  const at = Date.parse(session.start);
  const [list, beside] = await Promise.all([
    get<{ meetings?: Meeting[] }>(
      access,
      `/users/me/recordings?from=${day(at - 86_400_000)}&to=${day(at + 86_400_000)}&page_size=300`
    ),
    besideSession(db(), tutorUserId, session),
  ]);
  if (!list || !beside) return null;
  const meetings = list.meetings ?? [];
  let parts = recordingsFor(meetings, session, beside);
  // held on another day than booked: its room answers with the last time it was used
  const { meetingId } = session;
  if (!parts.length && beside.alone && !meetings.some((m) => String(m.id) === meetingId)) {
    const own = await get<Meeting>(
      access,
      `/meetings/${encodeURIComponent(meetingId!)}/recordings`
    );
    if (own) parts = recordingsFor([own], session, beside);
  }
  const ready = parts.filter((m) => transcriptsOf(m).length > 0);
  if (!ready.length || (ready.length < parts.length && over < LATE_MS)) return null;
  const said: string[] = [];
  for (const file of ready.flatMap(transcriptsOf)) {
    const res = await fetch(file.download_url!, {
      signal: giveUp(30_000),
      headers: { authorization: `Bearer ${access}` },
    });
    // half a session is never kept as if it were all of it: the next look takes them all
    if (!res.ok) {
      console.error(`[tutor-zoom] a transcript file answered ${res.status}`);
      return null;
    }
    said.push(transcriptText(parseTranscript(await res.text())));
  }
  const text = said.filter(Boolean).join("\n");
  const recordings = ready.flatMap((m) => m.uuid ?? []);
  return text.length >= 20 && recordings.length === ready.length ? { text, recordings } : null;
}

/** Keeps a session's transcript together with every recording it came from, so none of them can serve another
 *  session (keep_zoom_transcript, migration 20261229110000). False when one already does. */
export async function keepTranscript(
  d: SupabaseClient,
  tutorUserId: string,
  got: { text: string; recordings: string[] },
  of:
    | { booking: string; student: string }
    | { classSession: string; cohort: string }
    | { ownSession: string }
): Promise<boolean> {
  const { data, error } = await d.rpc("keep_zoom_transcript", {
    p_tutor: tutorUserId,
    p_recordings: got.recordings,
    p_body: got.text.slice(0, 200_000),
    p_booking: "booking" in of ? of.booking : null,
    p_student: "booking" in of ? of.student : null,
    p_session: "classSession" in of ? of.classSession : null,
    p_cohort: "classSession" in of ? of.cohort : null,
    p_own_session: "ownSession" in of ? of.ownSession : null,
  });
  if (error) console.error("[tutor-zoom] a transcript was not kept:", error.message);
  return !error && data === true;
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
    id: bookingId,
    start: booking.start,
    end: booking.end,
    meetingId,
  }).catch(() => null);
  if (!got) return false;
  return keepTranscript(d, tutorUserId, got, {
    booking: bookingId,
    student: booking.studentId,
  });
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
    id: sessionId,
    start: held.start,
    end: held.end,
    meetingId: null,
  }).catch(() => null);
  if (!got) return false;
  return keepTranscript(d, tutorUserId, got, { classSession: sessionId, cohort: held.cohortId });
}

type ClassRow = {
  id: string;
  cohort_id: string;
  scheduled_start: string;
  scheduled_end: string;
};

/** Zoom's webhook says a transcript is ready: find the tutor by their Zoom user id and the one
 *  session or class whose window the meeting started in, then pull the transcript. Answers what it
 *  was kept for, or null. */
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

/** A tutor removed Karman's app in Zoom: what we kept to reach their Zoom goes. */
export async function forgetZoom(zoomUserId: string): Promise<void> {
  const { error } = await db()
    .from("tutor_settings")
    .update({
      ...ZOOM_UNCHECKED,
      zoom_oauth_enc: null,
      zoom_connected_at: null,
      zoom_user_id: null,
      zoom_account_email: null,
      // so the tutor is told that it ended
      zoom_lost_at: new Date().toISOString(),
    })
    .eq("zoom_user_id", zoomUserId);
  if (error) throw new Error(error.message);
}
