import "server-only";
// The emails a booked session sends to the student, their parents and the tutor, each sent once
// whoever gets there first: our own route after it saved the session, or Cal's message about it. Cal can
// be quicker than our save (its message then names a session we do not know yet), so neither one alone
// is enough.
import { claimOnce, releaseClaim } from "@/lib/billing/alerts";
import {
  sendBookingCancellation,
  sendBookingConfirmation,
  sendBookingReschedule,
} from "@/lib/integrations/resend/booking-emails";
import {
  enqueueFailedEmail,
  serializeEmailArgs,
  type FailedEmailKind,
} from "@/lib/integrations/resend/email-queue";
import type { BookingRow } from "@/lib/supabase/queries/bookings";
import { createAdminClient } from "@/lib/supabase/server";
import { fullNameOr } from "@/lib/tutor-portal/person-name";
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

/** As the founder reads it, in an alert. */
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
    const { data: parents, error } = await supa
      .from("users")
      .select("email, time_zone")
      .in("id", parentIds);
    if (error) throw new Error(`booking people could not be read: ${error.message}`);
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
  uid: booking.id,
  sequence: 0,
  studentId: people.student.id,
  studentEmail: people.student.email,
  studentFirstName: people.student.first_name || "there",
  studentFullName: fullNameOr(people.student, "Student"),
  parentEmails: people.parentEmails,
  parentZones: people.parentZones,
  tutorName: fullNameOr(people.tutor, "Your tutor"),
  start: new Date(booking.scheduled_start),
  end: new Date(booking.scheduled_end),
  meetingUrl: booking.zoom_join_url,
  timeZone: people.student.time_zone ?? timeZone,
});

/** The sequence of a change made now: the seconds since the session was booked, so each is higher than the one
 *  before, whoever makes it, and one that waits in the queue keeps its own. */
const changeOf = (booking: BookingRow): number =>
  Math.max(1, Math.round((Date.now() - Date.parse(booking.created_at)) / 1000) || 1);

/** The name an email has in the queue. Cal's id, so a second move is not taken for the first. */
const queueName = (booking: BookingRow) => booking.cal_booking_uid ?? booking.id;

/** Sends it, or queues it to be sent again later. When neither works its claim is given back and it throws, so whoever
 *  comes next (the calendar's message sent again, or ./email-or-report.ts) sends it. */
async function sendOrQueue<A extends { uid: string }>(
  booking: BookingRow,
  args: A,
  send: (args: A) => Promise<void>,
  queue: { kind: FailedEmailKind; key: string },
  giveBack: () => Promise<void>
): Promise<void> {
  try {
    await send(args);
  } catch (err) {
    console.error(`[bookings] ${queue.kind} email failed, queueing:`, err);
    try {
      await enqueueFailedEmail({
        kind: queue.kind,
        payload: serializeEmailArgs(args),
        dedupeKey: queue.key,
        bookingId: booking.id,
        error: err,
      });
    } catch (lost) {
      await giveBack();
      throw lost;
    }
  }
}

type Sent = "confirmation_email_sent" | "cancellation_email_sent";

/** Takes a session's email in one step, so the route and Cal's message never both send it. */
async function take(booking: BookingRow, flag: Sent): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("bookings")
    .update(flags(flag, true))
    .eq("id", booking.id)
    .eq(flag, false)
    .select("id");
  if (error) throw error;
  return !!data?.length;
}
async function giveBack(booking: BookingRow, flag: Sent): Promise<void> {
  const { error } = await createAdminClient()
    .from("bookings")
    .update(flags(flag, false))
    .eq("id", booking.id);
  if (error) console.error(`[bookings] ${flag} was not given back:`, error.message);
}
const flags = (flag: Sent, is: boolean) =>
  flag === "confirmation_email_sent"
    ? { confirmation_email_sent: is }
    : { cancellation_email_sent: is };

/** "Your session is booked", once per session. A refused email is queued and sent again later. */
export async function emailBooked(
  booking: BookingRow,
  people: BookingPeople,
  timeZone: string | null
): Promise<void> {
  if (!(await take(booking, "confirmation_email_sent"))) return;
  const args = argsFor(booking, people, timeZone);
  await sendOrQueue(
    booking,
    args,
    sendBookingConfirmation,
    { kind: "booking_confirmation", key: `${queueName(booking)}:booking_confirmation` },
    () => giveBack(booking, "confirmation_email_sent")
  );
}

/** "Your session is canceled", once per session, whether our own cancel or Cal's message gets here first. */
export async function emailCanceled(
  booking: BookingRow,
  people: BookingPeople,
  timeZone: string | null,
  how: { late: boolean; forfeit: boolean; by: CanceledBy | null }
): Promise<void> {
  if (!(await take(booking, "cancellation_email_sent"))) return;
  const args = {
    ...argsFor(booking, people, timeZone),
    sequence: changeOf(booking),
    withinWindow: how.late,
    creditForfeited: how.forfeit,
    planTier: booking.plan_tier,
    canceledBy: how.by,
  };
  await sendOrQueue(
    booking,
    args,
    sendBookingCancellation,
    { kind: "booking_cancellation", key: `${queueName(booking)}:booking_cancellation` },
    () => giveBack(booking, "cancellation_email_sent")
  );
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
  const claim = `moved:${booking.id}:${from}:${start}`;
  if (!(await claimOnce(claim, "moved", undefined, "booking-email"))) return;
  const args = {
    ...argsFor(booking, people, timeZone),
    sequence: changeOf(booking),
    oldStart,
  };
  await sendOrQueue(
    booking,
    args,
    sendBookingReschedule,
    { kind: "booking_reschedule", key: `${queueName(booking)}:booking_reschedule:${start}` },
    () => releaseClaim(claim, "booking-email")
  );
}
