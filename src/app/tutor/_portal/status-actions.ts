"use server";

// After a session: the status (draft, send), the session's transcript or notes, and Zoom's Start.
// Each action reads the tutor again, checks the session is theirs (ownsBooking), validates its
// input with Zod, and refuses while an admin is only viewing as the tutor. Transcripts are private:
// they are read only here, by the session's tutor, and never reach a student or parent.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { ownsBooking, tutorCaller, tutorWriter } from "@/lib/tutor-portal/access";
import { firefliesNear } from "@/lib/tutor-portal/fireflies";
import { zoomMeeting, zoomTranscript } from "@/lib/tutor-portal/links";
import { unseal } from "@/lib/tutor-portal/secrets";
import { vttToText } from "@/lib/tutor-portal/status";
import {
  buildStatusDraft,
  sendStatus,
  type Channel,
  type StatusDraft,
} from "@/lib/tutor-portal/status-server";
import type { Done } from "./actions";

const db = () => createAdminClient() as unknown as SupabaseClient;
const NOT_YOURS = "This session isn't one of yours.";
const bookingId = z.string().uuid();

export async function actionDraftStatus(input: {
  bookingId: string;
  reviewed?: number;
}): Promise<Done<StatusDraft>> {
  const parsed = z
    .object({ bookingId, reviewed: z.number().int().min(0).max(200).optional() })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "That session wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to see this." };
  const booking = await ownsBooking(caller, parsed.data.bookingId);
  if (!booking) return { ok: false, error: NOT_YOURS };
  const draft = await buildStatusDraft(
    caller,
    parsed.data.bookingId,
    booking,
    parsed.data.reviewed ?? 0
  );
  return draft ? { ok: true, value: draft } : { ok: false, error: "That student wasn't found." };
}

const sendSchema = z.object({
  bookingId,
  subject: z.string().trim().min(3).max(120),
  text: z.string().trim().min(40).max(3800),
  via: z
    .array(z.enum(["portal", "chat", "email", "linked"]))
    .min(1)
    .max(4),
});

export async function actionSendStatus(
  input: z.infer<typeof sendSchema>
): Promise<Done<Channel[]>> {
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Write the status before sending." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const booking = await ownsBooking(caller, parsed.data.bookingId);
  if (!booking) return { ok: false, error: NOT_YOURS };
  if (Date.parse(booking.start) > Date.now())
    return { ok: false, error: "The status goes out once the session has begun." };
  const { subject, text, via } = parsed.data;
  const res = await sendStatus(caller, parsed.data.bookingId, booking, { subject, text }, via);
  return res.ok ? { ok: true, value: res.sent } : res;
}

// ---------------------------------------------------------------------------------------------
// A session's transcript or notes, from any notetaker

const transcriptSchema = z.object({
  bookingId,
  body: z.string().trim().min(20).max(200_000),
  source: z.enum(["paste", "upload"]),
});

export async function actionSaveTranscript(input: z.infer<typeof transcriptSchema>): Promise<Done> {
  const parsed = transcriptSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Paste the transcript or notes (a few lines at least)." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const booking = await ownsBooking(caller, parsed.data.bookingId);
  if (!booking) return { ok: false, error: NOT_YOURS };
  return keep(
    caller.userId,
    parsed.data.bookingId,
    booking.studentId,
    parsed.data.source,
    vttToText(parsed.data.body)
  );
}

async function keep(
  tutorUserId: string,
  booking: string,
  studentUserId: string,
  source: "paste" | "upload" | "fireflies" | "zoom",
  body: string
): Promise<Done> {
  const { error } = await db()
    .from("session_transcripts")
    .insert({
      tutor_user_id: tutorUserId,
      student_user_id: studentUserId,
      booking_id: booking,
      source,
      body: body.slice(0, 200_000),
    });
  return error
    ? { ok: false, error: "That didn't save. Try again." }
    : { ok: true, value: undefined };
}

const fetchSchema = z.object({
  bookingId,
  from: z.enum(["fireflies", "zoom"]),
  /** A Fireflies key typed in for this one fetch, when none is stored. */
  key: z.string().trim().min(10).max(200).optional(),
});

export async function actionFetchTranscript(input: z.infer<typeof fetchSchema>): Promise<Done> {
  const parsed = fetchSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "That didn't work. Check the key and try again." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const booking = await ownsBooking(caller, parsed.data.bookingId);
  if (!booking) return { ok: false, error: NOT_YOURS };
  const d = db();
  const { data: s } = await d
    .from("tutor_settings")
    .select("fireflies_key_enc")
    .eq("tutor_user_id", caller.userId)
    .maybeSingle();
  let text: string | null = null;
  if (parsed.data.from === "fireflies") {
    const key =
      parsed.data.key ??
      unseal((s as { fireflies_key_enc: string | null } | null)?.fireflies_key_enc);
    if (!key) return { ok: false, error: "Add your Fireflies key in Account first." };
    text = await firefliesNear(key, booking.start).catch(() => null);
  } else {
    const { data: b } = await d
      .from("bookings")
      .select("zoom_meeting_id")
      .eq("id", parsed.data.bookingId)
      .maybeSingle();
    const meeting = (b as { zoom_meeting_id: string | null } | null)?.zoom_meeting_id;
    if (!meeting) return { ok: false, error: "This session has no Zoom meeting of its own." };
    text = await zoomTranscript(caller.userId, meeting).catch(() => null);
  }
  if (!text) return { ok: false, error: "No transcript was found for this session yet." };
  return keep(caller.userId, parsed.data.bookingId, booking.studentId, parsed.data.from, text);
}

// ---------------------------------------------------------------------------------------------
// Zoom: the tutor's Start link for a session

/** The address the tutor opens to start this session: the session's own meeting, a new meeting
 *  made with Connect Zoom, or the tutor's personal meeting link. */
export async function actionStartLink(input: { bookingId: string }): Promise<Done<string>> {
  const parsed = z.object({ bookingId }).safeParse(input);
  if (!parsed.success) return { ok: false, error: NOT_YOURS };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to do that." };
  const booking = await ownsBooking(caller, parsed.data.bookingId);
  if (!booking) return { ok: false, error: NOT_YOURS };
  const d = db();
  const [{ data: b }, { data: s }] = await Promise.all([
    d
      .from("bookings")
      .select("zoom_start_url, zoom_join_url")
      .eq("id", parsed.data.bookingId)
      .maybeSingle(),
    d.from("tutor_settings").select("zoom_link").eq("tutor_user_id", caller.userId).maybeSingle(),
  ]);
  const row = b as { zoom_start_url: string | null; zoom_join_url: string | null } | null;
  if (row?.zoom_start_url) return { ok: true, value: row.zoom_start_url };
  if (!caller.readOnly && !row?.zoom_join_url) {
    const made = await zoomMeeting(caller.userId, {
      topic: "Karman session",
      start: booking.start,
      minutes: booking.minutes,
    }).catch(() => null);
    if (made) {
      await d
        .from("bookings")
        .update({ zoom_meeting_id: made.id, zoom_join_url: made.join, zoom_start_url: made.start })
        .eq("id", parsed.data.bookingId);
      return { ok: true, value: made.start };
    }
  }
  const link = row?.zoom_join_url ?? (s as { zoom_link: string | null } | null)?.zoom_link;
  return link
    ? { ok: true, value: link }
    : { ok: false, error: "Add your Zoom link in Account, then Start opens it." };
}
