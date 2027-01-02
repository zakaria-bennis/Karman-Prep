// An outside tutor's own sessions (the Tutor affiliate plan): when they meet each student on their code,
// kept in `tutor_own_sessions`, never among `bookings` (paid Karman hours). Server only. A caller here has
// already been checked: the actions (own-session-actions.ts) see that the student is on the tutor's code.
//   the link        with Zoom connected, one Zoom meeting for the session or the weekly series; else the
//                   tutor's personal link (Account), read when it is needed so a changed link is followed
//   the transcript  from the tutor's own Zoom, when it says one is ready (api/webhooks/tutor-zoom) or when
//                   the tutor opens the status first
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { zoomGap, type ZoomGap } from "./no-transcript";
import { zoomOpenTo } from "./links";
import { firstNameOr } from "./person-name";
import { personalZoomLinks } from "./zoom-links";
import { keepTranscript, zoomMeeting, zoomTranscript } from "./zoom";
import { inWindow } from "./zoom-parts";
import { allPages } from "./paged";
import type { Clash } from "./own-session-clash";
import { weekly } from "./own-session-days";

const db = () => createAdminClient() as unknown as SupabaseClient;
const DAY = 86_400_000;

export interface OwnSession {
  id: string;
  studentId: string;
  start: string;
  end: string;
  minutes: number;
  /** The way in, for both: Zoom starts the meeting when its own host joins. */
  join: string | null;
  /** The status written from Zoom's transcript, once. */
  written: string | null;
  sent: boolean;
  /** Copied or opened in the tutor's own email, and not emailed from here. */
  byHand: "copy" | "mail" | null;
  /** The student never came. */
  missed: boolean;
}

interface Row {
  id: string;
  tutor_user_id: string;
  student_user_id: string;
  starts_at: string;
  minutes: number;
  join_url: string | null;
  status_text: string | null;
  status_sent_at: string | null;
}
const COLUMNS =
  "id, tutor_user_id, student_user_id, starts_at, minutes, join_url, status_text, status_sent_at";

const endOf = (r: Pick<Row, "starts_at" | "minutes">) =>
  new Date(Date.parse(r.starts_at) + r.minutes * 60_000).toISOString();

const ofRow = (
  r: Row,
  link: string | null,
  missed = false,
  byHand: OwnSession["byHand"] = null
): OwnSession => ({
  id: r.id,
  studentId: r.student_user_id,
  start: r.starts_at,
  end: endOf(r),
  minutes: r.minutes,
  join: r.join_url ?? link,
  written: r.status_text,
  sent: !!r.status_sent_at,
  byHand,
  missed,
});

/** The sessions nobody came to. Read apart from the rest: until its column is in the database
 *  (20261230120000_own_session_no_show.sql) the read fails, none is missed, and every session still shows. */
async function missedSessions(d: SupabaseClient, tutorUserId: string, first: string) {
  const { data } = await d
    .from("tutor_own_sessions")
    .select("id")
    .eq("tutor_user_id", tutorUserId)
    .is("canceled_at", null)
    .not("no_show_at", "is", null)
    .gte("starts_at", first)
    // the newest, when there are more than one read holds
    .order("starts_at", { ascending: false })
    .limit(1000)
    .then(
      (r) => r,
      () => ({ data: null })
    );
  return new Set(((data ?? []) as { id: string }[]).map((r) => r.id));
}

/** Those whose status the tutor took out by hand. Read apart too: until its column is in the database
 *  (20261231163000_own_status_kept.sql) none is known to be. */
async function sentByHand(d: SupabaseClient, tutorUserId: string, first: string) {
  const { data } = await d
    .from("tutor_own_sessions")
    .select("id, status_sent_how")
    .eq("tutor_user_id", tutorUserId)
    .in("status_sent_how", ["copy", "mail"])
    .gte("starts_at", first)
    .order("starts_at", { ascending: false })
    .limit(1000)
    .then(
      (r) => r,
      () => ({ data: null })
    );
  return new Map(
    ((data ?? []) as { id: string; status_sent_how: "copy" | "mail" }[]).map((r) => [
      r.id,
      r.status_sent_how,
    ])
  );
}

/** Marks a session begun and not yet reported on as missed, or (`undo`) as held after all. "sent": its status went
 *  out, so it can't be missed. */
export async function markOwnNoShow(
  tutorUserId: string,
  id: string,
  undo: boolean
): Promise<"saved" | "sent" | "failed"> {
  const now = new Date().toISOString();
  const mark = db()
    .from("tutor_own_sessions")
    .update({ no_show_at: undo ? null : now })
    .eq("id", id)
    .eq("tutor_user_id", tutorUserId)
    .is("canceled_at", null)
    .lte("starts_at", now);
  // the mark can always be taken back
  const { data, error } = await (undo ? mark : mark.is("status_sent_at", null)).select("id");
  if (error) return "failed";
  if (data?.length) return "saved";
  return (await ownSessionById(tutorUserId, id).catch(() => null))?.sent ? "sent" : "failed";
}

/** A tutor's sessions with these students, the earliest first: thirteen weeks back, and every one ahead: one
 *  can be set up to a year out. */
export async function ownSessions(
  tutorUserId: string,
  studentIds: readonly string[],
  nowMs = Date.now()
): Promise<OwnSession[]> {
  if (studentIds.length === 0) return [];
  const d = db();
  const first = new Date(nowMs - 91 * DAY).toISOString();
  const [rows, missed, byHand, links] = await Promise.all([
    // a page at a time: 35 students twice a week are more than one read holds, and the sessions still
    // ahead were the ones left out
    allPages<Row>(
      (from, to) =>
        d
          .from("tutor_own_sessions")
          .select(COLUMNS)
          .eq("tutor_user_id", tutorUserId)
          .in("student_user_id", [...studentIds])
          .is("canceled_at", null)
          .gte("starts_at", first)
          .lte("starts_at", new Date(nowMs + 366 * DAY).toISOString())
          .order("starts_at")
          .order("id")
          .range(from, to),
      { strict: true }
    ),
    missedSessions(d, tutorUserId, first),
    sentByHand(d, tutorUserId, first),
    personalZoomLinks(d, [tutorUserId]),
  ]);
  const link = links.get(tutorUserId) ?? null;
  return rows.map((r) => ofRow(r, link, missed.has(r.id), byHand.get(r.id)));
}

/** What a student has coming, as the portal reads it with the account (portal/student-rows.ts). */
export type OwnSessionRow = Pick<
  Row,
  "id" | "tutor_user_id" | "starts_at" | "minutes" | "join_url"
>;
export const OWN_SESSION_COLUMNS = "id, tutor_user_id, starts_at, minutes, join_url";

export interface StudentOwnSession {
  id: string;
  start: string;
  end: string;
  join: string | null;
  /** The tutor's first name, when it is saved. */
  tutor: string | null;
}

/** Those of the tutor whose code the student is on, for their own calendar. Throws when that can't be read. */
export async function ownSessionsOfStudent(
  studentUserId: string,
  rows: readonly OwnSessionRow[]
): Promise<StudentOwnSession[]> {
  if (rows.length === 0) return [];
  const d = db();
  // a student who left the code no longer has that tutor's sessions
  const { data: on, error } = await d
    .from("tutor_affiliate_redemptions")
    .select("tutor_affiliates(tutor_user_id)")
    .eq("student_user_id", studentUserId)
    .is("removed_at", null)
    .maybeSingle();
  if (error) throw error;
  const tutorId = (on as { tutor_affiliates: { tutor_user_id: string } | null } | null)
    ?.tutor_affiliates?.tutor_user_id;
  if (!tutorId) return [];
  const [links, { data: tutor }] = await Promise.all([
    personalZoomLinks(d, [tutorId]),
    d.from("users").select("first_name, last_name").eq("id", tutorId).maybeSingle(),
  ]);
  return rows
    .filter((r) => r.tutor_user_id === tutorId)
    .map((r) => ({
      id: r.id,
      start: r.starts_at,
      end: endOf(r),
      join: r.join_url ?? links.get(tutorId) ?? null,
      tutor: firstNameOr(tutor, "") || null,
    }));
}

/** What the first of these times runs into, among all this tutor teaches, or null. `except`: sessions
 *  leaving their old times. */
export async function ownSessionClash(
  tutorUserId: string,
  starts: readonly string[],
  minutes: number,
  except: readonly string[] = []
): Promise<Clash | null> {
  const { data, error } = await db().rpc("own_session_clash", {
    p_tutor: tutorUserId,
    p_starts: starts,
    p_minutes: starts.map(() => minutes),
    p_except: except,
  });
  if (error) throw error;
  return data as Clash | null;
}

/** Adds one session, or one a week, all of them or none. Answers how many, or what is in the way. */
export async function addOwnSessions(
  tutor: { userId: string; name: string; zone: string },
  studentUserId: string,
  /** `picked`: the time as the tutor picked it (own-session-days.ts). */
  first: { start: string; minutes: number; picked?: string },
  weeks: number
): Promise<number | { clash: Clash } | null> {
  const starts = weekly(first.start, weeks, tutor.zone, first.picked);
  const d = db();
  const { data, error } = await d.rpc("add_own_sessions", {
    p_tutor: tutor.userId,
    p_student: studentUserId,
    p_starts: starts,
    p_minutes: first.minutes,
  });
  if (error) return null;
  const got = data as { done: "added"; ids: string[] } | ({ done: "clash" } & Clash);
  if (got.done === "clash") return { clash: got };
  // Zoom only once they are set, so a time that was taken leaves no meeting behind; without one, the
  // tutor's personal link is used
  const made = await zoomMeeting(tutor.userId, {
    topic: `SAT with ${tutor.name}`,
    start: first.start,
    minutes: first.minutes,
    weekly: starts.length > 1,
  }).catch(() => null);
  if (made?.join)
    await d.from("tutor_own_sessions").update({ join_url: made.join }).in("id", got.ids);
  return got.ids.length;
}

/** One of the tutor's own sessions, or null. */
export async function ownSessionById(tutorUserId: string, id: string): Promise<OwnSession | null> {
  const d = db();
  const [{ data }, links] = await Promise.all([
    d
      .from("tutor_own_sessions")
      .select(COLUMNS)
      .eq("id", id)
      .eq("tutor_user_id", tutorUserId)
      .is("canceled_at", null)
      .maybeSingle(),
    personalZoomLinks(d, [tutorUserId]),
  ]);
  return data ? ofRow(data as Row, links.get(tutorUserId) ?? null) : null;
}

/** The tutor put right when a session was, in its status to the parents: the Schedule says the same. Not once its status
 *  was emailed. False when it could not be saved. */
export async function correctOwnTime(
  tutorUserId: string,
  id: string,
  was: { start: string; minutes: number }
): Promise<boolean> {
  const session = await ownSessionById(tutorUserId, id).catch(() => null);
  if (!session) return false;
  const minute = (iso: string) => Math.floor(Date.parse(iso) / 60_000);
  if (minute(session.start) === minute(was.start) && session.minutes === was.minutes) return true;
  const { data, error } = await db()
    .from("tutor_own_sessions")
    .update({ starts_at: was.start, minutes: was.minutes })
    .eq("id", id)
    .eq("tutor_user_id", tutorUserId)
    .is("canceled_at", null)
    .or("status_sent_how.is.null,status_sent_how.neq.karman")
    .select("id");
  return !error && !!data?.length;
}

/** The session's transcript: the one kept, else fetched from the tutor's Zoom now and kept. */
export async function ownTranscript(tutorUserId: string, id: string): Promise<string | null> {
  const d = db();
  const read = async () => {
    const { data } = await d
      .from("tutor_own_sessions")
      .select("starts_at, minutes, transcript")
      .eq("id", id)
      .eq("tutor_user_id", tutorUserId)
      .is("canceled_at", null)
      .maybeSingle();
    return data as { starts_at: string; minutes: number; transcript: string | null } | null;
  };
  const row = await read();
  if (!row) return null;
  if (row.transcript) return row.transcript;
  // found by its time, not its meeting: a weekly series is one meeting with many recordings
  const got = await zoomTranscript(tutorUserId, {
    id,
    start: row.starts_at,
    end: endOf(row),
    meetingId: null,
  }).catch(() => null);
  if (!got) return null;
  await keepTranscript(d, tutorUserId, got, { ownSession: id });
  // what is kept, whoever kept it: Zoom's message may have come at the same moment
  return (await read())?.transcript ?? null;
}

/** Whether this tutor's statuses can be written from their Zoom (a key here, and their Zoom connected), and
 *  what stands in the way of its transcripts. */
export async function zoomFor(
  tutorUserId: string
): Promise<{ writes: boolean; gap: ZoomGap | null }> {
  const open = !!process.env.ANTHROPIC_API_KEY && zoomOpenTo("affiliate");
  const { data } = await db()
    .from("tutor_settings")
    .select("zoom_connected_at, zoom_lost_at, zoom_check")
    .eq("tutor_user_id", tutorUserId)
    .maybeSingle();
  const kept = data as Parameters<typeof zoomGap>[0];
  return { writes: open && !!kept?.zoom_connected_at, gap: zoomGap(kept, open) };
}

/** Longer than any writing takes: a turn this old with nothing written was cut off (a closed page). */
const CUT_OFF_MS = 10 * 60_000;

/** Takes the one writing a session's status has. False once it was taken. */
export async function claimOwnStatus(id: string, now = Date.now()): Promise<boolean> {
  const { data } = await db()
    .from("tutor_own_sessions")
    .update({ status_written_at: new Date(now).toISOString() })
    .eq("id", id)
    .is("status_text", null)
    .or(
      `status_written_at.is.null,status_written_at.lt.${new Date(now - CUT_OFF_MS).toISOString()}`
    )
    .select("id");
  return (data ?? []).length > 0;
}

/** Keeps what was written, or, with nothing written, gives the turn back. */
export async function keepOwnStatus(id: string, text: string | null): Promise<void> {
  await db()
    .from("tutor_own_sessions")
    .update(text ? { status_text: text.slice(0, 8000) } : { status_written_at: null })
    .eq("id", id);
}

/** Zoom says a transcript is ready: the one own session it fits, by the tutor's Zoom id and the time. */
export async function ownSessionOfRecording(event: {
  hostId: string;
  startTime: string;
}): Promise<{ tutorUserId: string; sessionId: string } | null> {
  const at = Date.parse(event.startTime);
  if (Number.isNaN(at)) return null;
  const d = db();
  const { data: s } = await d
    .from("tutor_settings")
    .select("tutor_user_id")
    .eq("zoom_user_id", event.hostId)
    .maybeSingle();
  const tutorUserId = (s as { tutor_user_id: string } | null)?.tutor_user_id;
  if (!tutorUserId) return null;
  const { data } = await d
    .from("tutor_own_sessions")
    .select(COLUMNS)
    .eq("tutor_user_id", tutorUserId)
    .is("canceled_at", null)
    .gte("starts_at", new Date(at - 4 * 3_600_000).toISOString())
    .lte("starts_at", new Date(at + 3_600_000).toISOString());
  const fits = ((data ?? []) as Row[]).filter((r) =>
    inWindow(event.startTime, { start: r.starts_at, end: endOf(r) })
  );
  // two sessions both fitting can't be told apart, so neither is chosen
  return fits.length === 1 ? { tutorUserId, sessionId: fits[0].id } : null;
}
