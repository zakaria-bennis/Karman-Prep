// What the site decided about a cancel (inside 24 hours or not, and that the hours go back), kept
// before Cal is asked to cancel (reliability B7, 2026-12-22). Cal tells its webhook the moment it
// cancels, often before our own request has written the booking; the webhook then judged the cancel by
// its 24-hour rule alone and recorded the hour as lost, on a tutor's cancel or a free late pass. It
// now reads the decision here. One row a booking (booking_cancellation_intents, migration
// 20261008080327); a later cancel of the same booking writes over it.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** How long a decision speaks for a booking that still says scheduled. By then our own request has
 *  written the booking, or Cal refused and nothing was cancelled. */
const FRESH_MS = 15 * 60_000;

export type CancelDecision = { withinWindow: boolean; forfeited: boolean };

/** Keeps the decision. Throws when it cannot: Cal is then not asked, and nothing was cancelled. */
export async function noteCancelDecision(
  db: SupabaseClient,
  of: { bookingId: string; actorId: string; scheduledStart: string; decision: CancelDecision },
  now = Date.now()
): Promise<void> {
  const { error } = await db.from("booking_cancellation_intents").upsert(
    {
      booking_id: of.bookingId,
      actor_id: of.actorId,
      scheduled_start: of.scheduledStart,
      within_window: of.decision.withinWindow,
      credit_forfeited: of.decision.forfeited,
      created_at: new Date(now).toISOString(),
    },
    { onConflict: "booking_id" }
  );
  if (error) throw new Error(`The cancel decision could not be kept: ${error.message}`);
}

/** The site's decision on a cancel under way, or null when it made none (cancelled on Cal's own
 *  pages). Throws when it cannot be read, so Cal sends its message again. */
export async function cancelDecisionOf(
  db: SupabaseClient,
  booking: { id: string; scheduled_start: string },
  now = Date.now()
): Promise<CancelDecision | null> {
  const { data, error } = await db
    .from("booking_cancellation_intents")
    .select("scheduled_start, within_window, credit_forfeited, created_at")
    .eq("booking_id", booking.id)
    .maybeSingle();
  if (error) throw new Error(`The cancel decision could not be read: ${error.message}`);
  const row = data as {
    scheduled_start: string;
    within_window: boolean;
    credit_forfeited: boolean;
    created_at: string;
  } | null;
  if (!row || now - Date.parse(row.created_at) > FRESH_MS) return null;
  if (Date.parse(row.scheduled_start) !== Date.parse(booking.scheduled_start)) return null;
  return { withinWindow: row.within_window, forfeited: row.credit_forfeited };
}
