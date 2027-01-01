import "server-only";
// A session canceled or moved on the site just as its status went out: its pay is held, and the founder told. Cal's
// own message does the same (api/webhooks/cal), under the same keys, so he hears once. Never throws.
import type { SupabaseClient } from "@supabase/supabase-js";
import { alertOnce } from "@/lib/billing/alerts";
import type { BookingRow } from "@/lib/supabase/queries/bookings";
import { payAfter } from "@/lib/tutor-pay/hold";
import { fullName, loadBookingPeople } from "./emails";

/** One email for each cancel, and for each move (Cal gives a moved session a new id). That its pay waits has a key of
 *  its own: it can turn out after the founder was told of a late change. */
export const cancelKey = (bookingId: string) => `cal-late-cancel:${bookingId}`;
export const moveKey = (uid: string) => `cal-late-move:${uid}`;
export const payKey = (key: string) => `pay-held:${key}`;

export async function holdAndTell(
  db: SupabaseClient,
  booking: BookingRow,
  why: "canceled" | "moved"
): Promise<void> {
  try {
    const pay = await payAfter(db, booking.id, why);
    if (!pay) return;
    const people = await loadBookingPeople(booking);
    const who = people
      ? `${fullName(people.student)} with ${fullName(people.tutor)}`
      : "a Private session";
    await alertOnce(
      payKey(
        why === "canceled" ? cancelKey(booking.id) : moveKey(booking.cal_booking_uid ?? booking.id)
      ),
      "pay-held",
      {
        subject: `${why === "canceled" ? "Canceled" : "Moved"} after its status: ${who}`,
        lines: [`The session of ${booking.scheduled_start} was ${why} on the site.`, pay],
      }
    );
  } catch (e) {
    console.error(`[bookings] the pay of ${booking.id} was not looked at:`, (e as Error).message);
  }
}
