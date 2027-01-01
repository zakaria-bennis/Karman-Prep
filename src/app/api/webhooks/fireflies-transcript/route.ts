// ============================================================
// POST /api/webhooks/fireflies-transcript
//
// Fireflies pings us when a meeting transcript is ready. The
// payload is minimal — just `meetingId`. We:
//   1. Auth via ?token=<FIREFLIES_WEBHOOK_TOKEN> query param.
//   2. Insert the raw payload into webhook_events. The unique
//      partial index on (source, external_event_id) gives us
//      idempotent dedup for free.
//   3. GraphQL-fetch the full transcript from Fireflies.
//   4. Match it to a booking by its time and its Zoom room,
//      or refuse (findMatchingBooking).
//   5. Update the booking with transcript + tutor_hours.
//   6. If the booking is 1:1 (private/elite per Decision #4),
//      kick off OpenAI to generate the status draft and store
//      it on bookings.status_draft. Insert an in-app notification
//      for the tutor.
//   7. Return 200 once it is done, or settled with nothing to do.
//      A failure answers 500 and is tried again when it is sent
//      again, up to MOST_TRIES.
//
// Auth model: shared secret in URL. Cheaper than HMAC, fine for
// Fireflies' webhook model. Rotate by changing the env var and
// re-configuring the webhook in Fireflies' dashboard.
// ============================================================

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import crypto from "node:crypto";
import { withWebhookInstrumentation } from "@/lib/observability/webhook";
import { createAdminClient } from "@/lib/supabase/server";
import type { TablesUpdate } from "@/types/supabase";
import {
  fetchFirefliesTranscript,
  renderTranscriptText,
  parseZoomMeetingId,
} from "@/lib/integrations/fireflies/client";
import {
  LONGEST_SESSION_MS,
  mayBeEarlier,
  pickBookingByTime,
  TRANSCRIPT_TIME_WINDOW_MS,
} from "@/lib/integrations/fireflies/match-booking";
import {
  generateStatusDraft,
  type StatusDraft,
} from "@/lib/integrations/openai/generate-status-draft";
import type { Json } from "@/types/supabase";

export const runtime = "nodejs";

interface FirefliesWebhookBody {
  // Fireflies uses snake_case in their actual payloads — these are
  // the canonical field names we see in production:
  meeting_id?: string;
  event?: string;
  // Older / alternate shapes some sources send (kept for safety):
  meetingId?: string;
  transcriptId?: string;
  transcript_id?: string;
  eventType?: string;
  id?: string;
  /** Test pings include this and a meeting_id of "test_00000000". */
  timestamp?: number;
}

/** Fireflies uses literal "test_00000000" as the meeting id for
 *  webhook test pings. We log them but skip transcript fetch. */
const FIREFLIES_TEST_MEETING_ID = "test_00000000";

/** Tiers eligible for auto-recap in v1. Per Decision #4 we ship
 *  1:1 only; group classes are deferred until we design a per-
 *  student-vs-shared recap flow for them. */
const ONE_ON_ONE_TIERS = new Set(["private", "elite"]);

/** Constant-time token check, so response timing doesn't leak how much of the token matched. */
function tokenMatches(given: string | null, expected: string): boolean {
  if (given === null) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const POST = withWebhookInstrumentation("fireflies", async (request: Request) => {
  // ── Auth ────────────────────────────────────────────────
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const expected = process.env.FIREFLIES_WEBHOOK_TOKEN;
  if (!expected || !tokenMatches(token, expected)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // ── Parse payload ───────────────────────────────────────
  // Read body as text first so we can log it even if JSON parsing
  // fails. Fireflies test pings have shipped with various shapes
  // over the years; this lets us see exactly what they sent.
  const rawText = await request.text();
  let body: FirefliesWebhookBody;
  let parseError: string | null = null;
  try {
    body = JSON.parse(rawText || "{}") as FirefliesWebhookBody;
  } catch (err) {
    body = {};
    parseError = err instanceof Error ? err.message : "json_parse_failed";
  }

  // Defensively dig for the meeting id — Fireflies uses snake_case
  // (meeting_id) but accept camelCase variants too.
  const externalId =
    body.meeting_id || body.transcript_id || body.meetingId || body.transcriptId || body.id || null;
  const eventName = body.event || body.eventType || null;

  const supabase = createAdminClient();

  // ── 1. Persist raw payload (dedup on conflict) ─────────
  // Log EVERY incoming request — even ones without a meeting id
  // and even ones with malformed JSON. The webhook_events table
  // is our source of truth for "did Fireflies actually call us?".
  const { data: webhookRow, error: insErr } = await supabase
    .from("webhook_events")
    .insert({
      source: "fireflies",
      external_event_id: externalId,
      event_type: eventName,
      raw_payload: (parseError
        ? { _parse_error: parseError, _raw: rawText.slice(0, 2000) }
        : body) as unknown as Json,
    })
    .select("id")
    .single();

  if (insErr) {
    // Sent before: done once is done, and one that failed is tried again.
    if (insErr.code === "23505" && externalId) return again(externalId, supabase);
    console.error("[fireflies-webhook] insert failed:", insErr.message);
    return NextResponse.json({ error: "log_failed" }, { status: 500 });
  }

  const webhookEventId = webhookRow.id as string;

  // If the payload didn't include a meeting id, we've still
  // logged the request — but we can't process further. Mark it
  // as processed-with-error and return 200 so Fireflies stops
  // retrying.
  if (!externalId) {
    await supabase
      .from("webhook_events")
      .update({
        processed: true,
        processed_at: new Date().toISOString(),
        error_message: parseError
          ? `payload not JSON: ${parseError}`
          : "payload missing meeting_id/transcript_id/id",
      })
      .eq("id", webhookEventId);
    return NextResponse.json({ received: true, note: "no_meeting_id" }, { status: 200 });
  }

  // Fireflies sends a synthetic test ping with this fixed id when
  // the user clicks "Test Webhook". Don't try to GraphQL-fetch
  // a transcript that doesn't exist — log success and return.
  if (externalId === FIREFLIES_TEST_MEETING_ID) {
    await supabase
      .from("webhook_events")
      .update({
        processed: true,
        processed_at: new Date().toISOString(),
        error_message: "fireflies test ping (synthetic) — logged, no transcript fetch attempted",
      })
      .eq("id", webhookEventId);
    return NextResponse.json({ received: true, note: "test_ping" }, { status: 200 });
  }

  return handle(webhookEventId, externalId, 1, supabase);
});

/** Runs the steps for one logged event and writes how it went. A session with no booking behind it is
 *  settled (nothing changes by sending it again now); any other failure answers 500, so Fireflies sends it
 *  again, until MOST_TRIES. */
async function handle(eventId: string, externalId: string, attempt: number, supabase: Supabase) {
  const mark = (row: Partial<TablesUpdate<"webhook_events">>) =>
    supabase
      .from("webhook_events")
      .update({ attempts: attempt, ...row })
      .eq("id", eventId);
  const now = () => new Date().toISOString();
  try {
    await processWebhook(eventId, externalId, supabase);
    await mark({ processed: true, processed_at: now(), error_message: null });
    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[fireflies-webhook] processing failed (${externalId}):`, message);
    if (message.startsWith(NO_BOOKING)) {
      await mark({ processed: true, processed_at: now(), error_message: message });
      return NextResponse.json({ received: true, note: NO_BOOKING }, { status: 200 });
    }
    const last = attempt >= MOST_TRIES;
    await mark({
      processed: false,
      error_message: message,
      ...(last ? { gave_up_at: now() } : {}),
    });
    return last
      ? NextResponse.json({ received: true, note: "gave_up" }, { status: 200 })
      : NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}

/** An event that was logged before. */
async function again(externalId: string, supabase: Supabase) {
  const duplicate = () => NextResponse.json({ received: true, duplicate: true }, { status: 200 });
  if (externalId === FIREFLIES_TEST_MEETING_ID) return duplicate();
  const { data: was, error } = await supabase
    .from("webhook_events")
    .select("id, error_message, attempts, gave_up_at")
    .eq("source", "fireflies")
    .eq("external_event_id", externalId)
    .maybeSingle();
  if (error || !was) return NextResponse.json({ error: "log_failed" }, { status: 500 });
  // done, given up on, or being worked on this moment
  if (!was.error_message || was.gave_up_at) return duplicate();
  // of two sent together, one takes it: the error is cleared while it is tried
  const attempt = was.attempts + 1;
  const { data: mine } = await supabase
    .from("webhook_events")
    .update({ attempts: attempt, error_message: null })
    .eq("id", was.id)
    .eq("attempts", was.attempts)
    .select("id");
  return mine?.length ? handle(was.id, externalId, attempt, supabase) : duplicate();
}

/** How many times one event is worked on before it is left for the admin (Today, Settings). */
const MOST_TRIES = 5;
const NO_BOOKING = "no_booking_match";

type Supabase = ReturnType<typeof createAdminClient>;

async function processWebhook(webhookEventId: string, externalId: string, supabase: Supabase) {
  // ── Fetch transcript from Fireflies ──────────────────────
  const transcript = await fetchFirefliesTranscript(externalId);
  const transcriptText = renderTranscriptText(transcript.sentences);
  const durationMinutes = Math.round(transcript.duration ?? 0);
  const tutorHours = Number(((transcript.duration ?? 0) / 1).toFixed(2)); // duration already in minutes? double-check Fireflies docs
  // Fireflies returns duration in minutes — tutor_hours = minutes / 60
  const hours = Number(((transcript.duration ?? 0) / 60).toFixed(2));

  // ── Match transcript to a booking ───────────────────────
  const zoomId = parseZoomMeetingId(transcript.meeting_link);
  const booking = await findMatchingBooking(supabase, {
    zoomMeetingId: zoomId,
    transcriptDateMs: transcript.date,
    minutes: transcript.duration ?? 0,
    attended: (transcript.meeting_attendees ?? []).map((a) => a.email ?? ""),
  });

  if (!booking) {
    throw new Error(
      `${NO_BOOKING} (zoom_id=${zoomId ?? "n/a"}, transcript_date=${transcript.date})`
    );
  }

  // Link the webhook event back to the booking for audit trail.
  await supabase.from("webhook_events").update({ booking_id: booking.id }).eq("id", webhookEventId);

  // ── Save transcript on the booking ──────────────────────
  const baseUpdate = {
    transcript: transcriptText,
    transcript_source: "fireflies" as const,
    transcript_received_at: new Date().toISOString(),
    tutor_hours: hours,
    // Defensive: only set duration if it was missing on the booking.
    // Most bookings already have it from Stripe-auto-places.
    ...(booking.duration_minutes ? {} : { duration_minutes: durationMinutes }),
  };

  // ── Decision #4: 1:1 (private/elite) only in v1 ─────────
  const isOneOnOne = ONE_ON_ONE_TIERS.has(booking.plan_tier);
  // (We now support group sessions too — recap content excludes
  //  student names per product spec. The 1:1 gate is removed.)
  void isOneOnOne;
  void tutorHours;

  // ── Generate status draft via OpenAI ────────────────────
  // For group sessions: GPT writes a class-level recap (no names).
  // For 1:1: personalized to the one student.
  let draft: StatusDraft | null = null;
  let draftError: string | null = null;
  try {
    const isGroup = booking.plan_tier === "small_group";
    draft = await generateStatusDraft(transcriptText, {
      sessionType: isGroup ? "group" : "individual",
      studentName: isGroup ? undefined : studentDisplayName(booking),
      tutorName: tutorDisplayName(booking),
      sessionDate: formatSessionDate(booking.scheduled_start),
      sessionDurationMinutes: durationMinutes,
    });
  } catch (err) {
    draftError = err instanceof Error ? err.message : String(err);
    console.error("[fireflies-webhook] OpenAI draft failed:", draftError);
  }

  const { error: notSaved } = await supabase
    .from("bookings")
    .update(baseUpdate)
    .eq("id", booking.id);
  if (notSaved) throw new Error(`transcript not saved: ${notSaved.message}`);
  // a status that went out keeps its words: those are the ones the tutor approved, and a parent whose email
  // failed is sent them again
  const { data: waiting, error: notDrafted } = await supabase
    .from("bookings")
    .update({
      status_draft: (draft ?? { error: draftError }) as unknown as Json,
      status_draft_created_at: new Date().toISOString(),
    })
    .eq("id", booking.id)
    .or("recap_email_sent.is.null,recap_email_sent.eq.false")
    .select("id");
  if (notDrafted) throw new Error(`draft not saved: ${notDrafted.message}`);
  if (!waiting?.length) return;

  // ── Notify the tutor ────────────────────────────────────
  await supabase.from("notifications").insert({
    user_id: booking.tutor_id,
    type: "recap_draft_ready",
    title: draft
      ? `Session recap draft ready for ${studentDisplayName(booking)}`
      : `Transcript saved — write recap manually for ${studentDisplayName(booking)}`,
    body: draft
      ? "GPT-4 drafted a recap email. Open the session to review and send."
      : `OpenAI couldn't generate the draft (${draftError?.slice(0, 100) ?? "unknown error"}). The transcript is saved — write the recap manually.`,
    link: `/tutor/sessions/${booking.id}/status-draft`,
  });

  console.log(
    `[fireflies-webhook] processed booking ${booking.id} — draft ${draft ? "OK" : "FAILED"}`
  );
}

// ──────────────────────────────────────────────────────────
// Booking-matching logic
// ──────────────────────────────────────────────────────────

interface BookingMatch {
  id: string;
  tutor_id: string;
  student_id: string;
  plan_tier: string;
  cohort_id: string | null;
  scheduled_start: string;
  duration_minutes: number | null;
  zoom_meeting_id: string | null;
  zoom_join_url: string | null;
  tutor: { first_name: string | null; last_name: string | null; email: string | null } | null;
  student: { first_name: string | null; last_name: string | null; email: string | null } | null;
}

const BOOKING_SELECT = `
  id, tutor_id, student_id, plan_tier, cohort_id, scheduled_start, duration_minutes,
  zoom_meeting_id, zoom_join_url,
  tutor:users!bookings_tutor_id_fkey(first_name, last_name, email),
  student:users!bookings_student_id_fkey(first_name, last_name, email)
`;

/** The session a recording is of, or null when that is not certain: a transcript must never reach another family.
 *  The recording's own time decides, for a tutor may use one Zoom room for everyone. Within half an hour of it:
 *   1. a session in the room that was recorded: its own, or with none noted, its tutor's personal one;
 *   2. without one, a session that has no room noted, when its student is named among those who attended.
 *  An earlier session in that room that was still going on when the recording began may be the one recorded, for
 *  a recording can be stopped and started again: then it is not certain either.
 *  Canceled and missed sessions have no recording. Two that could both be it: `ambiguous_time_match`, kept on
 *  webhook_events for the admin to settle. */
async function findMatchingBooking(
  supabase: Supabase,
  args: {
    zoomMeetingId: string | null;
    transcriptDateMs: number | null;
    minutes: number;
    attended: string[];
  }
): Promise<BookingMatch | null> {
  const { zoomMeetingId: room, transcriptDateMs: at } = args;
  if (!at) return null;
  const near = at - TRANSCRIPT_TIME_WINDOW_MS;
  const held = (since = near) =>
    supabase
      .from("bookings")
      .select(BOOKING_SELECT)
      .gte("scheduled_start", new Date(since).toISOString())
      .lte("scheduled_start", new Date(at + TRANSCRIPT_TIME_WINDOW_MS).toISOString())
      .in("status", ["scheduled", "completed"])
      .order("scheduled_start", { ascending: true })
      .limit(50);
  const noRoom = (since?: number) =>
    held(since).is("zoom_meeting_id", null).is("zoom_join_url", null);
  // a read that failed is tried again, and is never "no session"
  const read = async (query: ReturnType<typeof held>) => {
    const { data, error } = await query;
    if (error) throw new Error(`sessions not read: ${error.message}`);
    return (data ?? []).map(normalize);
  };

  if (room) {
    const since = at - LONGEST_SESSION_MS;
    const [byId, byLink, inTheirs] = await Promise.all([
      read(held(since).eq("zoom_meeting_id", room)),
      read(held(since).ilike("zoom_join_url", `%/${room}%`)),
      tutorsOf(supabase, room).then((tutors) =>
        tutors.length ? read(noRoom(since).in("tutor_id", tutors)) : []
      ),
    ]);
    const linked = byLink.filter((b) => parseZoomMeetingId(b.zoom_join_url) === room);
    const all = [...byId, ...linked, ...inTheirs];
    const found = pickOne(
      all.filter((b) => Date.parse(b.scheduled_start) >= near),
      at
    );
    if (found) {
      const earlier = all.find(
        (b) =>
          Date.parse(b.scheduled_start) < near &&
          mayBeEarlier(endOf(b), Date.parse(found.scheduled_start), at, args.minutes)
      );
      if (earlier) throw notCertain([earlier.id, found.id]);
      return found;
    }
  }

  const emails = args.attended.map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!emails.length) return null;
  const unnoted = await read(noRoom());
  return pickOne(
    unnoted.filter((b) => b.student?.email && emails.includes(b.student.email.toLowerCase())),
    at
  );
}

const notCertain = (ids: string[]) =>
  new Error(
    `ambiguous_time_match (${ids.length} bookings could be it, admin must resolve manually): ${ids.join(", ")}`
  );

const endOf = (b: BookingMatch) =>
  Date.parse(b.scheduled_start) + (b.duration_minutes ?? 60) * 60_000;

/** The tutors whose personal Zoom link (Account) is this room: a session with no meeting of its own is held there. */
async function tutorsOf(supabase: Supabase, room: string): Promise<string[]> {
  const { data, error } = await (supabase as unknown as SupabaseClient)
    .from("tutor_settings")
    .select("tutor_user_id, zoom_link")
    .ilike("zoom_link", `%/${room}%`);
  if (error) throw new Error(`tutors' rooms not read: ${error.message}`);
  return ((data ?? []) as { tutor_user_id: string; zoom_link: string }[])
    .filter((t) => parseZoomMeetingId(t.zoom_link) === room)
    .map((t) => t.tutor_user_id);
}

/** The one nearest in time, when no other comes close (match-booking.ts). */
function pickOne(found: BookingMatch[], at: number): BookingMatch | null {
  // a class has a row for each student, and one recording: its first row stands for it
  const sessions = new Map<string, BookingMatch>();
  for (const b of found) {
    const key = b.cohort_id ? `${b.cohort_id}@${Date.parse(b.scheduled_start)}` : b.id;
    if (!sessions.has(key)) sessions.set(key, b);
  }
  const decision = pickBookingByTime(
    [...sessions.values()].map((b) => ({
      id: b.id,
      scheduledStartMs: Date.parse(b.scheduled_start),
    })),
    at
  );
  if (decision.kind === "ambiguous") throw notCertain(decision.candidateIds);
  return decision.kind === "match" ? found.find((b) => b.id === decision.id)! : null;
}

// Supabase joined relations come back as arrays sometimes; normalize.
function normalize(row: unknown): BookingMatch {
  const r = row as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? (v[0] ?? null) : v);
  return {
    id: r.id as string,
    tutor_id: r.tutor_id as string,
    student_id: r.student_id as string,
    plan_tier: r.plan_tier as string,
    cohort_id: (r.cohort_id as string | null) ?? null,
    scheduled_start: r.scheduled_start as string,
    duration_minutes: (r.duration_minutes as number | null) ?? null,
    zoom_meeting_id: (r.zoom_meeting_id as string | null) ?? null,
    zoom_join_url: (r.zoom_join_url as string | null) ?? null,
    tutor: arr(r.tutor) as BookingMatch["tutor"],
    student: arr(r.student) as BookingMatch["student"],
  };
}

function studentDisplayName(b: BookingMatch): string {
  const s = b.student;
  if (!s) return "Student";
  return [s.first_name, s.last_name].filter(Boolean).join(" ") || s.email || "Student";
}

function tutorDisplayName(b: BookingMatch): string {
  const t = b.tutor;
  if (!t) return "Tutor";
  return [t.first_name, t.last_name].filter(Boolean).join(" ") || t.email || "Tutor";
}

function formatSessionDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}
