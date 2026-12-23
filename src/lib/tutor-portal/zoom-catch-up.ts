// The hourly look for transcripts Zoom did not announce. Zoom sends its "transcript is ready" message only
// to some paid plans, and any message can be lost, so each connected tutor's sessions and classes of the
// last day and a half are asked for once an hour until their transcript is kept. A 1:1 session's status is
// then drafted, as the webhook does. Nothing is sent. Server only; never throws.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readWaiting } from "@/lib/student-memory/read-session";
import { createAdminClient } from "@/lib/supabase/server";
import { linkReady } from "./links";
import { draftForBooking } from "./status-server";
import { pullClassTranscript, pullZoomTranscript } from "./zoom";

/** Zoom takes about twice a session's length to write its transcript. */
const WAIT_MS = 30 * 60_000;
const BACK_MS = 36 * 3_600_000;
/** The most asked for in one go, so the job stays short. */
const MOST = 25;

type Held = { id: string; tutor_id: string; scheduled_start: string; scheduled_end: string };
type Booking = Held & { student_id: string };
type Class = Held & { cohort_id: string };

export async function catchUpTranscripts(
  now = Date.now()
): Promise<{ sessions: number; classes: number; read: number }> {
  const out = { sessions: 0, classes: 0, read: 0 };
  // with no Zoom to ask there may still be transcripts from another notetaker to read
  if (!linkReady("zoom")) return { ...out, read: await readWaiting() };
  try {
    const d = createAdminClient() as unknown as SupabaseClient;
    const { data: linked, error } = await d
      .from("tutor_settings")
      .select("tutor_user_id")
      .not("zoom_connected_at", "is", null)
      .limit(1000);
    if (error) throw new Error(error.message);
    const tutors = ((linked ?? []) as { tutor_user_id: string }[]).map((t) => t.tutor_user_id);
    const drafts: Booking[] = [];
    if (tutors.length) {
      const from = new Date(now - BACK_MS).toISOString();
      const to = new Date(now - WAIT_MS).toISOString();
      const [bookings, classes] = await Promise.all([
        d
          .from("bookings")
          .select("id, tutor_id, student_id, scheduled_start, scheduled_end")
          .in("tutor_id", tutors)
          .is("cohort_id", null)
          .not("status", "in", "(cancelled,no_show)")
          .gte("scheduled_end", from)
          .lte("scheduled_end", to)
          .limit(200),
        d
          .from("sessions")
          .select("id, tutor_id, cohort_id, scheduled_start, scheduled_end")
          .in("tutor_id", tutors)
          .not("cohort_id", "is", null)
          .neq("status", "cancelled")
          .gte("scheduled_end", from)
          .lte("scheduled_end", to)
          .limit(200),
      ]);
      const own = (bookings.data ?? []) as Booking[];
      const held = (classes.data ?? []) as Class[];
      const [haveOwn, haveHeld] = await Promise.all([
        kept(d, "booking_id", own),
        kept(d, "session_id", held),
      ]);
      for (const b of own.filter((x) => !haveOwn.has(x.id)).slice(0, MOST))
        if (
          await pullZoomTranscript(b.tutor_id, b.id, {
            studentId: b.student_id,
            start: b.scheduled_start,
            end: b.scheduled_end,
          })
        ) {
          out.sessions += 1;
          drafts.push(b);
        }
      for (const c of held.filter((x) => !haveHeld.has(x.id)).slice(0, MOST))
        if (
          await pullClassTranscript(c.tutor_id, c.id, {
            cohortId: c.cohort_id,
            start: c.scheduled_start,
            end: c.scheduled_end,
          })
        )
          out.classes += 1;
    }
    // read first: the status names what the transcript says was taught
    out.read = await readWaiting();
    for (const b of drafts)
      await draftForBooking(b.tutor_id, b.id).catch((e) =>
        console.error("[tutor-zoom] a status draft failed:", (e as Error).message)
      );
  } catch (e) {
    console.error("[tutor-zoom] the hourly look failed:", (e as Error).message);
  }
  return out;
}

async function kept(
  d: SupabaseClient,
  column: "booking_id" | "session_id",
  held: readonly Held[]
): Promise<Set<string>> {
  if (!held.length) return new Set();
  const { data, error } = await d
    .from("session_transcripts")
    .select(column)
    .in(
      column,
      held.map((h) => h.id)
    )
    .eq("source", "zoom");
  if (error) throw new Error(error.message);
  return new Set(((data ?? []) as unknown as Record<string, string>[]).map((r) => r[column]));
}
