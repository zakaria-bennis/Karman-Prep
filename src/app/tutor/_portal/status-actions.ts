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
import { unseal } from "@/lib/tutor-portal/secrets";
import {
  buildStatusDraft,
  keepEdits,
  sendStatus,
  type Channel,
  type StatusDraft,
} from "@/lib/tutor-portal/status-server";
import { parseTranscript, transcriptText } from "@/lib/tutor-portal/transcript";
import { pullZoomTranscript, zoomMeeting } from "@/lib/tutor-portal/zoom";
import type { Done } from "./actions";

const db = () => createAdminClient() as unknown as SupabaseClient;
const NOT_YOURS = "This session isn't one of yours.";
const bookingId = z.string().uuid();

export async function actionDraftStatus(input: {
  bookingId: string;
  reviewed?: number;
  /** Write the draft again from what is known now, over the kept one. */
  fresh?: boolean;
}): Promise<Done<StatusDraft>> {
  const parsed = z
    .object({
      bookingId,
      reviewed: z.number().int().min(0).max(200).optional(),
      fresh: z.boolean().optional(),
    })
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
    parsed.data.reviewed ?? 0,
    // an admin only viewing reads the kept draft and never replaces it
    { fresh: !!parsed.data.fresh && !caller.readOnly }
  );
  return draft ? { ok: true, value: draft } : { ok: false, error: "That student wasn't found." };
}

const keepSchema = z.object({
  bookingId,
  subject: z.string().max(120),
  text: z.string().max(3800),
  picks: z.array(z.string().max(120)).max(10).optional(),
});

/** Keeps the tutor's edits to a status not yet sent, so a refresh or another device shows them. */
export async function actionKeepStatus(input: z.infer<typeof keepSchema>): Promise<Done> {
  const parsed = keepSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That status is too long to keep." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (!(await ownsBooking(caller, parsed.data.bookingId))) return { ok: false, error: NOT_YOURS };
  const { bookingId: id, ...edit } = parsed.data;
  return (await keepEdits(id, edit))
    ? { ok: true, value: undefined }
    : { ok: false, error: "Your edits weren't kept. Copy them before leaving." };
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
  // a status makes the session payable, so only for a session that took place
  if (booking.status === "cancelled" || booking.status === "no_show")
    return { ok: false, error: "This session didn't take place, so it has no status." };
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
    transcriptText(parseTranscript(parsed.data.body))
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

const fetchSchema = z.object({ bookingId, from: z.enum(["fireflies", "zoom"]) });

export async function actionFetchTranscript(input: z.infer<typeof fetchSchema>): Promise<Done> {
  const parsed = fetchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That didn't work. Try again." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const booking = await ownsBooking(caller, parsed.data.bookingId);
  if (!booking) return { ok: false, error: NOT_YOURS };
  const none = "No transcript was found for this session yet.";
  if (parsed.data.from === "zoom")
    return (await pullZoomTranscript(caller.userId, parsed.data.bookingId, booking))
      ? { ok: true, value: undefined }
      : { ok: false, error: none };
  const { data: s } = await db()
    .from("tutor_settings")
    .select("fireflies_key_enc")
    .eq("tutor_user_id", caller.userId)
    .maybeSingle();
  const key = unseal((s as { fireflies_key_enc: string | null } | null)?.fireflies_key_enc);
  if (!key) return { ok: false, error: "Add your Fireflies key in Account first." };
  const text = await firefliesNear(key, booking.start).catch(() => null);
  if (!text) return { ok: false, error: none };
  return keep(caller.userId, parsed.data.bookingId, booking.studentId, "fireflies", text);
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
