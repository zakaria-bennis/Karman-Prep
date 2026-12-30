// The hourly work on finished sessions. First the transcripts: Zoom sends its "transcript is ready" message
// only to some paid plans, and any message can be lost, so each connected tutor's sessions and classes of
// the last day and a half are asked for until their transcript is kept. Then the statuses: written here
// rather than when Zoom's message comes, because Cloudflare lets this job run for minutes and the message's
// for seconds. One the AI could not write is tried again for a few hours. Nothing is sent, and a tutor's own
// words are never replaced. Server only; never throws.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readWaiting } from "@/lib/student-memory/read-session";
import { createAdminClient } from "@/lib/supabase/server";
import { tutorById } from "./access";
import { linkReady } from "./links";
import { writeOwnStatus } from "./own-status";
import { draftForBooking, type Kept } from "./status-server";
import { pullClassTranscript, pullZoomTranscript } from "./zoom";
import { turn } from "./zoom-turn";

/** Zoom takes a while after a session to write its transcript. */
const WAIT_MS = 30 * 60_000;
const BACK_MS = 36 * 3_600_000;
/** How long after its session, or after a transcript that came later, a status the AI could not write is tried
 *  again. */
const AGAIN_MS = 6 * 3_600_000;
/** The most asked of Zoom, and the most written, in one go, so the job stays short. */
const MOST = 25;
const MOST_WRITTEN = 10;
/** Nothing new is begun after this: Cloudflare ends the job at 15 minutes. The next one takes the rest. */
const RUN_MS = 11 * 60_000;

type Held = { id: string; tutor_id: string; scheduled_start: string; scheduled_end: string };
type Booking = Held & {
  student_id: string;
  recap_email_sent: boolean | null;
  status_pending: Kept | null;
};
type Class = Held & { cohort_id: string };
type Look = { sessions: number; classes: number; read: number; written: number };

export async function catchUpTranscripts(now = Date.now()): Promise<Look> {
  const out: Look = { sessions: 0, classes: 0, read: 0, written: 0 };
  const zoom = linkReady("zoom");
  const until = Date.now() + RUN_MS;
  try {
    const d = createAdminClient() as unknown as SupabaseClient;
    const linked = zoom ? await connected(d) : [];
    const span = {
      from: new Date(now - BACK_MS).toISOString(),
      to: new Date(now - WAIT_MS).toISOString(),
    };
    if (linked.length) await fetchKarman(d, linked, span, out, now);
    // read first: the status names what the transcript says was taught
    out.read = await readWaiting();
    if (linked.length) {
      for (const b of await unwritten(d, linked, span, now))
        if (Date.now() < until && (await draftForBooking(b.tutor_id, b.id).catch(failed)))
          out.written += 1;
      out.written += await writeOwn(d, linked, now, until);
    }
  } catch (e) {
    console.error("[tutor-zoom] the hourly look failed:", (e as Error).message);
  }
  return out;
}

const failed = (e: unknown) => {
  console.error("[tutor-zoom] a status draft failed:", (e as Error).message);
  return null;
};

async function connected(d: SupabaseClient): Promise<string[]> {
  const { data, error } = await d
    .from("tutor_settings")
    .select("tutor_user_id")
    .not("zoom_connected_at", "is", null)
    .limit(1000);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { tutor_user_id: string }[]).map((t) => t.tutor_user_id);
}

type Span = { from: string; to: string };

/** Karman's own 1:1 sessions of these days, the newest first: one that never had a recording does not keep
 *  a new one waiting. */
async function bookingsOf(d: SupabaseClient, tutors: string[], span: Span): Promise<Booking[]> {
  const { data, error } = await d
    .from("bookings")
    .select(
      "id, tutor_id, student_id, scheduled_start, scheduled_end, recap_email_sent, status_pending"
    )
    .in("tutor_id", tutors)
    .is("cohort_id", null)
    .not("status", "in", "(cancelled,no_show)")
    .gte("scheduled_end", span.from)
    .lte("scheduled_end", span.to)
    .order("scheduled_end", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as Booking[];
}

async function fetchKarman(
  d: SupabaseClient,
  tutors: string[],
  span: Span,
  out: Look,
  now: number
) {
  const [own, classes] = await Promise.all([
    bookingsOf(d, tutors, span),
    d
      .from("sessions")
      .select("id, tutor_id, cohort_id, scheduled_start, scheduled_end")
      .in("tutor_id", tutors)
      .not("cohort_id", "is", null)
      .neq("status", "cancelled")
      .gte("scheduled_end", span.from)
      .lte("scheduled_end", span.to)
      .order("scheduled_end", { ascending: false })
      .limit(200),
  ]);
  const held = (classes.data ?? []) as Class[];
  const [haveOwn, haveHeld] = await Promise.all([
    kept(d, "booking_id", own, ["zoom"]),
    kept(d, "session_id", held, ["zoom"]),
  ]);
  for (const b of turn(
    own.filter((x) => !haveOwn.has(x.id)),
    MOST,
    now
  ))
    if (
      await pullZoomTranscript(b.tutor_id, b.id, {
        studentId: b.student_id,
        start: b.scheduled_start,
        end: b.scheduled_end,
      })
    )
      out.sessions += 1;
  for (const c of turn(
    held.filter((x) => !haveHeld.has(x.id)),
    MOST,
    now
  ))
    if (
      await pullClassTranscript(c.tutor_id, c.id, {
        cohortId: c.cohort_id,
        start: c.scheduled_start,
        end: c.scheduled_end,
      })
    )
      out.classes += 1;
}

/** Sessions with a transcript whose status is not written from it yet. */
async function unwritten(
  d: SupabaseClient,
  tutors: string[],
  span: Span,
  now: number
): Promise<Booking[]> {
  const waiting = (await bookingsOf(d, tutors, span)).filter((b) => {
    const draft = b.status_pending;
    if (b.recap_email_sent || draft?.by === "tutor") return false;
    if (!draft?.fromTranscript) return true;
    return !draft.polished && now - Date.parse(b.scheduled_end) < AGAIN_MS;
  });
  const have = await kept(d, "booking_id", waiting, ["zoom", "fireflies"]);
  return waiting.filter((b) => have.has(b.id)).slice(0, MOST_WRITTEN);
}

/** Outside tutors' own sessions, each from its own transcript (own-status.ts writes a status once). */
async function writeOwn(
  d: SupabaseClient,
  tutors: string[],
  now: number,
  until: number
): Promise<number> {
  const { data, error } = await d
    .from("tutor_own_sessions")
    .select("id, tutor_user_id, starts_at, minutes, transcript_at")
    .in("tutor_user_id", tutors)
    .is("canceled_at", null)
    .is("status_text", null)
    .is("status_sent_at", null)
    // the longest is four hours
    .gte("starts_at", new Date(now - BACK_MS - 4 * 3_600_000).toISOString())
    .lte("starts_at", new Date(now - WAIT_MS).toISOString())
    .order("starts_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  type Own = {
    id: string;
    tutor_user_id: string;
    starts_at: string;
    minutes: number;
    transcript_at: string | null;
  };
  const over = ((data ?? []) as Own[]).filter((s) => {
    const end = Date.parse(s.starts_at) + s.minutes * 60_000;
    if (now - end < WAIT_MS || now - end >= BACK_MS) return false;
    return !s.transcript_at || now - Math.max(end, Date.parse(s.transcript_at)) < AGAIN_MS;
  });
  let written = 0;
  for (const s of turn(over, MOST, now)) {
    if (written >= MOST_WRITTEN || Date.now() >= until) break;
    const tutor = await tutorById(s.tutor_user_id);
    if (tutor && (await writeOwnStatus(tutor, s.id).catch(failed))) written += 1;
  }
  return written;
}

async function kept(
  d: SupabaseClient,
  column: "booking_id" | "session_id",
  held: readonly { id: string }[],
  sources: string[]
): Promise<Set<string>> {
  if (!held.length) return new Set();
  const { data, error } = await d
    .from("session_transcripts")
    .select(column)
    .in(
      column,
      held.map((h) => h.id)
    )
    .in("source", sources);
  if (error) throw new Error(error.message);
  return new Set(((data ?? []) as unknown as Record<string, string>[]).map((r) => r[column]));
}
