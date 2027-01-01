// What POST /api/tutor/status answers: a status drafted after a session, its transcript fetched from the
// tutor's own Zoom or Fireflies, and an outside tutor's status written from Zoom's. Each reads the tutor
// again and checks the session is theirs, and refuses a change while an admin is only viewing as the tutor.
// Transcripts are private: they are read only here, by the session's tutor.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Done } from "@/app/tutor/_portal/actions";
import { begun } from "@/lib/attendance/rules";
import { within } from "@/lib/quiz/hand-in";
import { createAdminClient } from "@/lib/supabase/server";
import { ownsBooking, tutorCaller, tutorWriter } from "./access";
import { DRAFT_MS } from "./ai";
import { firefliesNear } from "./fireflies";
import { ownTranscript } from "./own-sessions";
import { writeOwnStatus } from "./own-status";
import { unseal } from "./secrets";
import { buildStatusDraft, type StatusDraft } from "./status-server";
import { mineToReport } from "./to-report";
import { pullZoomTranscript } from "./zoom";
import { besideSession } from "./zoom-parts";

const db = () => createAdminClient() as unknown as SupabaseClient;
const NOT_YOURS = "This session isn't one of yours.";

export const statusAsk = z.discriminatedUnion("ask", [
  z
    .object({
      ask: z.literal("draft"),
      bookingId: z.string().uuid(),
      reviewed: z.number().int().min(0).max(200).optional(),
      /** Write the draft again from what is known now, over the kept one. */
      fresh: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      ask: z.literal("transcript"),
      bookingId: z.string().uuid(),
      from: z.enum(["fireflies", "zoom"]),
    })
    .strict(),
  z.object({ ask: z.literal("own"), sessionId: z.string().uuid() }).strict(),
]);
export type StatusAsk = z.infer<typeof statusAsk>;
type Of<K extends StatusAsk["ask"]> = Omit<Extract<StatusAsk, { ask: K }>, "ask">;

export async function draftFor(input: Of<"draft">): Promise<Done<StatusDraft>> {
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to see this." };
  const booking = await mineToReport(caller, input.bookingId);
  if (!booking) return { ok: false, error: NOT_YOURS };
  if (!begun(booking.start, Date.now()))
    return { ok: false, error: "The status is written once the session has begun." };
  const draft = await buildStatusDraft(
    caller,
    input.bookingId,
    booking,
    input.reviewed ?? 0,
    // an admin only viewing reads what is kept, or a plain draft: nothing is written, fetched or saved
    { fresh: !!input.fresh && !caller.readOnly, viewing: caller.readOnly }
  );
  return draft ? { ok: true, value: draft } : { ok: false, error: "That student wasn't found." };
}

export async function fetchTranscript(input: Of<"transcript">): Promise<Done> {
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const booking = await ownsBooking(caller, input.bookingId);
  if (!booking) return { ok: false, error: NOT_YOURS };
  const none = "No transcript was found for this session yet.";
  const settings = async () => {
    const { data } = await db()
      .from("tutor_settings")
      .select("fireflies_key_enc, zoom_connected_at")
      .eq("tutor_user_id", caller.userId)
      .maybeSingle();
    return data as { fireflies_key_enc: string | null; zoom_connected_at: string | null } | null;
  };
  if (input.from === "zoom") {
    if (await pullZoomTranscript(caller.userId, input.bookingId, booking))
      return { ok: true, value: undefined };
    // Zoom refusing us ends the connection (./links.ts accessFor): say that, not "no transcript"
    return {
      ok: false,
      error: (await settings())?.zoom_connected_at
        ? none
        : "Zoom isn't connected any more. Connect it again in Account.",
    };
  }
  const key = unseal((await settings())?.fireflies_key_enc);
  if (!key) return { ok: false, error: "Add your Fireflies key in Account first." };
  const beside = await besideSession(db(), caller.userId, {
    id: input.bookingId,
    start: booking.start,
    meetingId: null,
  });
  const text = beside && (await firefliesNear(key, booking, beside.others).catch(() => null));
  if (!text) return { ok: false, error: none };
  const { error } = await db()
    .from("session_transcripts")
    .insert({
      tutor_user_id: caller.userId,
      student_user_id: booking.studentId,
      booking_id: input.bookingId,
      source: "fireflies",
      body: text.slice(0, 200_000),
    });
  return error
    ? { ok: false, error: "That didn't save. Try again." }
    : { ok: true, value: undefined };
}

/** An outside tutor's status from Zoom's transcript, written the first time it is asked for. No text: the
 *  draft stands, for want of a transcript, or (`heard`) of a status written from the one there is. */
export type OwnWritten = { text: string | null; heard: boolean };
export async function ownStatusFor(input: Of<"own">): Promise<Done<OwnWritten>> {
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (caller.kind !== "affiliate") return { ok: true, value: { text: null, heard: false } };
  const until = Date.now() + DRAFT_MS;
  const text = await writeOwnStatus(caller, input.sessionId, until).catch((e: unknown) => {
    console.error("[tutor] a status was not written:", e instanceof Error ? e.name : "unknown");
    return null;
  });
  // one that is kept is read in a moment; Zoom is not waited for again
  const kept = () => within(ownTranscript(caller.userId, input.sessionId), 2_000, null);
  const heard = text !== null || !!(await kept());
  return { ok: true, value: { text, heard } };
}
