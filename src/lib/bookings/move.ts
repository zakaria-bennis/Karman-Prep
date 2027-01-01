import "server-only";
/*
 * Carrying out a move the rules have allowed (./rules.ts, checkMove): for the family's route
 * (/api/bookings/reschedule), and for the founder when a tutor asked him (./move-asks.ts).
 *
 * Cal.com makes a NEW booking (new uid, new Zoom meeting) on a reschedule, so the row takes the new uid
 * and the Zoom fields are refreshed. Every move is recorded in booking_changes, and the family is emailed.
 * The caller holds the student's booking lock (./state.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { rescheduleBooking } from "@/lib/integrations/cal";
import {
  enableMeetingRegistration,
  extractZoomMeetingId,
  registerAttendee,
  ZoomAdapterError,
} from "@/lib/integrations/zoom";
import { updateBooking, type BookingRow } from "@/lib/supabase/queries/bookings";
import { emailMoved } from "./emails";
import { emailOrReport } from "./email-or-report";
import { holdAndTell } from "./pay-held";
import { recordChange } from "./state";

/** Throws when the booking could not be marked. `calendar`: Cal refused or did not answer, and nothing
 *  was moved. */
export async function carryOutMove(
  db: SupabaseClient,
  c: {
    booking: BookingRow & { cal_booking_uid: string };
    newStart: string;
    /** users.id of who moves it. */
    by: string;
    /** Moved by Karman, not the family: it never counts against the student. */
    byKarman: boolean;
    late: boolean;
    usesPass: boolean;
    /** The time zone the emails say the times in. */
    zone: string;
    reason?: string;
  }
): Promise<{ ok: true; booking: BookingRow } | { ok: false; calendar: unknown }> {
  const { booking } = c;
  let calResp;
  try {
    calResp = await rescheduleBooking({
      calBookingUid: booking.cal_booking_uid,
      newStart: c.newStart,
      reason: c.reason,
    });
  } catch (err) {
    console.error("[bookings] cal did not move a session:", String(err));
    return { ok: false, calendar: err };
  }

  const meetingUrl = calResp.meetingUrl ?? null;
  const zoomMeetingId = extractZoomMeetingId(meetingUrl);
  const updated = await updateBooking(booking.id, {
    rescheduled_from: booking.scheduled_start,
    scheduled_start: calResp.start,
    scheduled_end: calResp.end,
    cal_booking_uid: calResp.uid || booking.cal_booking_uid,
    // the session's one move is the family's; Karman's leaves it
    reschedule_count: c.byKarman ? booking.reschedule_count : booking.reschedule_count + 1,
    cancelled_within_window: c.late,
    credit_forfeited: false,
    zoom_join_url: zoomMeetingId
      ? await joinUrlFor(db, booking.student_id, zoomMeetingId, meetingUrl)
      : meetingUrl,
    zoom_meeting_id: zoomMeetingId,
    zoom_start_url: null,
  });

  await recordChange(db, {
    bookingId: booking.id,
    studentId: booking.student_id,
    kind: "move",
    late: c.late,
    usedLatePass: c.usesPass,
    byTutor: c.byKarman,
    fromStart: booking.scheduled_start,
    toStart: calResp.start,
    byUserId: c.by,
  });

  await holdAndTell(db, updated, "moved");
  // sent here or from Cal's message, whichever is first (./emails.ts)
  await emailOrReport(updated, "moved", (people) =>
    emailMoved(updated, people, c.zone, new Date(booking.scheduled_start))
  );
  return { ok: true, booking: updated };
}

/** The student registered on the new meeting, by their own name and email; Cal's link when that fails. */
async function joinUrlFor(
  db: SupabaseClient,
  studentId: string,
  meetingId: string,
  fallback: string | null
): Promise<string | null> {
  try {
    await enableMeetingRegistration(meetingId);
    const { data: student } = await db
      .from("users")
      .select("first_name, last_name, email")
      .eq("id", studentId)
      .maybeSingle();
    if (!student?.email) return fallback;
    const reg = await registerAttendee({
      meetingId,
      firstName: student.first_name || "Karman",
      lastName: student.last_name || "",
      email: student.email,
    });
    return reg.join_url;
  } catch (err) {
    console.error(
      "[bookings] zoom re-registration failed (falling back to Cal URL):",
      err instanceof ZoomAdapterError ? err.toString() : err
    );
    return fallback;
  }
}
