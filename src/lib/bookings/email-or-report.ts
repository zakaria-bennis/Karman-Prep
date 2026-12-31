import "server-only";
/*
 * A session's email that could be neither sent nor queued (./emails.ts). Nobody may come back for it: a session with
 * no calendar id gets no message from the calendar, and one whose message has already come gets no second. So it is
 * tried once more at once, and then the founder is told, on Today and by email.
 */
import { alertOnce } from "@/lib/billing/alerts";
import type { BookingRow } from "@/lib/supabase/queries/bookings";
import { fullName, loadBookingPeople, type BookingPeople } from "./emails";

/** Never throws: an email that fails never takes back what was done to the session. */
export async function emailOrReport(
  booking: BookingRow,
  what: "booked" | "moved" | "canceled",
  send: (people: BookingPeople) => Promise<void>
): Promise<void> {
  let people: BookingPeople | null = null;
  for (let tries = 0; tries < 2; tries += 1) {
    try {
      people = await loadBookingPeople(booking);
      if (people) await send(people);
      return;
    } catch (err) {
      console.error(`[bookings] a ${what} email did not go out:`, (err as Error)?.message ?? err);
    }
  }
  const when = new Date(booking.scheduled_start).toLocaleString("en-US", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/Chicago",
  });
  const who = people ? `${fullName(people.student)} with ${fullName(people.tutor)}` : "A session";
  await alertOnce(`booking-email:${what}:${booking.id}:${when}`, "booking-email", {
    subject: `${who}: ${what}, and the family may not know`,
    lines: [
      `The session of ${when} Central was ${what}, and the email about it could not be sent.`,
      "Check that the student, their parents and the tutor know.",
    ],
  });
}
