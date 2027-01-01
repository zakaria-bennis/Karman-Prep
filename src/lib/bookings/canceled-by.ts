import "server-only";
/*
 * Who canceled a session, for the words of its email: from what the site wrote down before the calendar was told
 * (./cancel.ts), else from the address the calendar names. Null when neither says, or when it was Karman: the email then
 * says only that it was canceled.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BookingRow } from "@/lib/supabase/queries/bookings";
import { isParentOf } from "./family";

export type CanceledBy = "tutor" | "student" | "parent";

/** Whose account it was. An admin is none of the three. */
export async function roleOn(
  db: SupabaseClient,
  booking: Pick<BookingRow, "student_id" | "tutor_id">,
  actorId: string
): Promise<CanceledBy | null> {
  if (actorId === booking.tutor_id) return "tutor";
  if (actorId === booking.student_id) return "student";
  return isParentOf(db, actorId, booking.student_id).then(
    (is) => (is ? "parent" : null),
    (e: unknown) => {
      // the email goes out without it rather than not at all
      console.error("[bookings] who canceled could not be read", (e as Error)?.message ?? e);
      return null;
    }
  );
}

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
  )
    return roleOn(db, booking, kept.actor_id);
  const is = (email: string) => !!cal.by && email.trim().toLowerCase() === cal.by;
  if (is(cal.tutor)) return "tutor";
  if (is(cal.student)) return "student";
  return cal.parents.some(is) ? "parent" : null;
}
