import "server-only";
/*
 * Who canceled a session, for the words of its email: from what the site wrote down before the calendar was told
 * (./cancel.ts), else from the address the calendar names. Null when neither says: the email then does not either.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BookingRow } from "@/lib/supabase/queries/bookings";

export type CanceledBy = "tutor" | "student" | "parent";

export async function whoCanceled(
  db: SupabaseClient,
  booking: Pick<BookingRow, "id" | "scheduled_start" | "student_id" | "tutor_id">,
  /** On Cal itself: the address of whoever pressed, and whose it could be. */
  cal: { by: string | undefined; student: string; tutor: string; parents: readonly string[] }
): Promise<CanceledBy | null> {
  const { data, error } = await db
    .from("booking_cancellation_intents")
    .select("actor_id, scheduled_start")
    .eq("booking_id", booking.id)
    .maybeSingle();
  // the email goes out without it rather than not at all
  if (error) console.error("[bookings] who canceled could not be read", error.message);
  const kept = data as { actor_id: string | null; scheduled_start: string } | null;
  if (
    kept?.actor_id &&
    // a cancel of this very session: one moved since is another
    Date.parse(kept.scheduled_start) === Date.parse(booking.scheduled_start)
  ) {
    if (kept.actor_id === booking.tutor_id) return "tutor";
    return kept.actor_id === booking.student_id ? "student" : "parent";
  }
  const is = (email: string) => !!cal.by && email.trim().toLowerCase() === cal.by;
  if (is(cal.tutor)) return "tutor";
  if (is(cal.student)) return "student";
  return cal.parents.some(is) ? "parent" : null;
}
