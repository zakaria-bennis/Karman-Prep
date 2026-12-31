import "server-only";
// The emails a booked session sends to the student, their parents and the tutor, each sent once
// whoever gets there first: our own route after it saved the session, or Cal's message about it. Cal can
// be quicker than our save (its message then names a session we do not know yet), so neither one alone
// is enough.
import { claimOnce } from "@/lib/billing/alerts";
import {
  sendBookingCancellation,
  sendBookingConfirmation,
  sendBookingReschedule,
} from "@/lib/integrations/resend/booking-emails";
import { enqueueFailedEmail, serializeEmailArgs } from "@/lib/integrations/resend/email-queue";
import type { BookingRow } from "@/lib/supabase/queries/bookings";
import { createAdminClient } from "@/lib/supabase/server";
import type { CanceledBy } from "./canceled-by";

interface UserRow {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  time_zone: string | null;
}

export interface BookingPeople {
  student: UserRow;
  tutor: UserRow;
  parentEmails: string[];
  /** Each parent's own time zone, by their address. */
  parentZones: Record<string, string | null>;
}

export function fullName(u: UserRow): string {
  const joined = [u.first_name, u.last_name].filter(Boolean).join(" ").trim();
  return joined || u.email || "Karman user";
}

/** Everyone a session's emails go to, or null when the student or the tutor has no record. Throws when
 *  they could not be read. */
export async function loadBookingPeople(
  booking: Pick<BookingRow, "student_id" | "tutor_id">
): Promise<BookingPeople | null> {
  const supa = createAdminClient();
  const [studentRead, tutorRead, linksRead] = await Promise.all([
    supa
      .from("users")
      .select("id, email, first_name, last_name, time_zone")
      .eq("id", booking.student_id)
      .maybeSingle(),
    supa
      .from("users")
      .select("id, email, first_name, last_name, time_zone")
      .eq("id", booking.tutor_id)
      .maybeSingle(),
    supa
      .from("parent_student_links")
      .select("parent_user_id")
      .eq("student_user_id", booking.student_id),
  ]);
  // a read that failed is not "no such person": thrown, so Cal is told and the event is not lost
  const failed = studentRead.error ?? tutorRead.error ?? linksRead.error;
  if (failed) throw new Error(`booking people could not be read: ${failed.message}`);
  const [student, tutor, parentLinks] = [studentRead.data, tutorRead.data, linksRead.data];
  if (!student || !tutor) return null;

  const parentEmails: string[] = [];
  const parentZones: Record<string, string | null> = {};
  if (parentLinks && parentLinks.length > 0) {
    const parentIds = parentLinks.map((l) => l.parent_user_id);
    const { data: parents } = await supa
      .from("users")
      .select("email, time_zone")
      .in("id", parentIds);
    for (const p of parents ?? [])
      if (p.email) {
        parentEmails.push(p.email);
        parentZones[p.email] = p.time_zone;
      }
  }
  return { student: student as UserRow, tutor: tutor as UserRow, parentEmails, parentZones };
}

/** `timeZone` is where it was booked from, for a student whose own zone is not saved. */
const argsFor = (booking: BookingRow, people: BookingPeople, timeZone: string | null) => ({
  uid: booking.cal_booking_uid ?? booking.id,
  studentId: people.student.id,
  studentEmail: people.student.email,
  studentFirstName: people.student.first_name || "there",
  studentFullName: fullName(people.student),
  parentEmails: people.parentEmails,
  parentZones: people.parentZones,
  tutorName: fullName(people.tutor),
  start: new Date(booking.scheduled_start),
  end: new Date(booking.scheduled_end),
  meetingUrl: booking.zoom_join_url,
  timeZone: people.student.time_zone ?? timeZone,
});

/** "Your session is booked", once per session. A refused email is queued and sent again later. */
export async function emailBooked(
  booking: BookingRow,
  people: BookingPeople,
  timeZone: string | null
): Promise<void> {
  // taken in one step, so the route and Cal's message never both send it
  const { data: mine, error } = await createAdminClient()
    .from("bookings")
    .update({ confirmation_email_sent: true })
    .eq("id", booking.id)
    .eq("confirmation_email_sent", false)
    .select("id");
  if (error) throw error;
  if (!mine?.length) return;
  const args = argsFor(booking, people, timeZone);
  try {
    await sendBookingConfirmation(args);
  } catch (err) {
    console.error("[bookings] confirmation email failed, queueing:", err);
    await enqueueFailedEmail({
      kind: "booking_confirmation",
      payload: serializeEmailArgs(args),
      dedupeKey: `${args.uid}:booking_confirmation`,
      bookingId: booking.id,
      error: err,
    });
  }
}

/** "Your session is canceled", once per session, whether our own cancel or Cal's message gets here first. */
export async function emailCanceled(
  booking: BookingRow,
  people: BookingPeople,
  timeZone: string | null,
  how: { late: boolean; forfeit: boolean; by: CanceledBy | null }
): Promise<void> {
  const { data: mine, error } = await createAdminClient()
    .from("bookings")
    .update({ cancellation_email_sent: true })
    .eq("id", booking.id)
    .eq("cancellation_email_sent", false)
    .select("id");
  if (error) throw error;
  if (!mine?.length) return;
  const args = {
    ...argsFor(booking, people, timeZone),
    withinWindow: how.late,
    creditForfeited: how.forfeit,
    planTier: booking.plan_tier,
    canceledBy: how.by,
  };
  try {
    await sendBookingCancellation(args);
  } catch (err) {
    console.error("[bookings] cancel email failed, queueing:", err);
    await enqueueFailedEmail({
      kind: "booking_cancellation",
      payload: serializeEmailArgs(args),
      dedupeKey: `${args.uid}:booking_cancellation`,
      bookingId: booking.id,
      error: err,
    });
  }
}

/** "Your session moved", once per new time. `booking` holds the new time. */
export async function emailMoved(
  booking: BookingRow,
  people: BookingPeople,
  timeZone: string | null,
  oldStart: Date
): Promise<void> {
  const start = new Date(booking.scheduled_start).toISOString();
  const from = oldStart.toISOString();
  if (
    !(await claimOnce(`moved:${booking.id}:${from}:${start}`, "moved", undefined, "booking-email"))
  )
    return;
  const args = { ...argsFor(booking, people, timeZone), oldStart };
  try {
    await sendBookingReschedule(args);
  } catch (err) {
    console.error("[bookings] move email failed, queueing:", err);
    await enqueueFailedEmail({
      kind: "booking_reschedule",
      payload: serializeEmailArgs(args),
      dedupeKey: `${args.uid}:booking_reschedule:${start}`,
      bookingId: booking.id,
      error: err,
    });
  }
}
