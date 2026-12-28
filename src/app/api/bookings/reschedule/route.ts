// ============================================================
// POST /api/bookings/reschedule
//
// Moves a booking to a new start time, by the student, a parent
// connected to them, or their tutor.
//
// A student's move (a parent's is the same) follows the Schedule's rules (src/lib/bookings/rules.ts):
//   · one move per session (the DB CHECK bookings_reschedule_cap, kept as
//     it is; it also stops "daisy chaining" a session along),
//   · three moves a month across all sessions, in the student's own month,
//   · with less than 24 hours' notice it spends the package's one free
//     late pass; with the pass spent it is refused (message the tutor),
//   · the new time inside the 24-hour to 4-week window, and Private 10's
//     one session a week.
// A move keeps the session's length (Cal keeps it), so hours do not change
// and tokens stay where they are.
//
// A tutor's move never costs the student: no rule, no pass, no move
// counted, and the session's own one move is left for the student.
//
// Cal.com makes a NEW booking (new uid, new Zoom meeting) on reschedule,
// so the row takes the new uid and the Zoom fields are refreshed.
// Every move is recorded in booking_changes.
// ============================================================

import { emailMoved, loadBookingPeople } from "@/lib/bookings/emails";
import { clerkIdOf, isParentOf } from "@/lib/bookings/family";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rescheduleBooking, CalAdapterError } from "@/lib/integrations/cal";
import {
  enableMeetingRegistration,
  extractZoomMeetingId,
  registerAttendee,
  ZoomAdapterError,
} from "@/lib/integrations/zoom";
import { createAdminClient } from "@/lib/supabase/server";
import {
  findBookingById,
  getActiveSubscription,
  getUserUuidByClerkId,
  updateBooking,
} from "@/lib/supabase/queries/bookings";
import {
  checkMove,
  isPack,
  refusal,
  zoneOr,
  type ChangeAllowed,
  type Pack,
} from "@/lib/bookings/rules";
import {
  dropLock,
  loadStudentBookings,
  othersOf,
  recordChange,
  takeLock,
  type BookingLock,
} from "@/lib/bookings/state";
import { already, calSays, refuse, say, SAY, shownBooking } from "../replies";
import { rescheduleBookingBodySchema } from "../schemas";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return say(401, SAY.signIn);

  const parsed = rescheduleBookingBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return say(400, SAY.body, { issues: parsed.error.issues });
  const body = parsed.data;

  const found = await findBookingById(body.bookingId);
  if (!found) return say(404, SAY.notFound);
  if (found.status !== "scheduled") return already(found.status);

  const db = createAdminClient() as unknown as SupabaseClient;
  const callerUuid = await getUserUuidByClerkId(userId);
  if (!callerUuid) return say(403, SAY.forbidden);
  const byTutor = callerUuid === found.tutor_id;
  const byStudent = callerUuid === found.student_id;
  if (!byTutor && !byStudent && !(await isParentOf(db, callerUuid, found.student_id)))
    return say(403, SAY.forbidden);
  // the plan and the hours are the student's, whoever is asking
  const clerkId = byTutor || byStudent ? userId : await clerkIdOf(db, found.student_id);
  if (!clerkId) return say(404, SAY.account);

  let pack: Pack | null = null;
  if (!byTutor) {
    // the Schedule is for Private sessions; anything else is moved by the tutor or the admin
    if (found.plan_tier !== "private") return say(403, SAY.tutorOnly);
    const sub = await getActiveSubscription(clerkId);
    // the hours held, though another plan (a Cohort seat) may stand above them
    pack = sub?.planIds.find(isPack) ?? null;
    if (!pack) return refuse(refusal("plan"));
  }
  // whoever changes it, one change at a time
  const studentId = found.student_id;
  const taken = await takeLock(db, studentId);
  if (taken === "error") return say(500, SAY.broke);
  if (taken === "busy") return say(429, SAY.busy);
  const lock: BookingLock = taken;

  try {
    // read again under the lock: a press that waited for it must not act on the session as it was
    // before the other one moved or canceled it
    const booking = await findBookingById(body.bookingId);
    if (!booking) return say(404, SAY.notFound);
    if (booking.status !== "scheduled") return already(booking.status);
    if (!booking.cal_booking_uid) return say(409, SAY.noCalendar);
    // held, and on its way to being paid: its hour is used
    if (booking.recap_email_sent) return say(409, SAY.reported);
    const start = Date.parse(booking.scheduled_start);
    let verdict: ChangeAllowed;
    const now = Date.now();
    if (pack) {
      const state = await loadStudentBookings(
        db,
        { studentUuid: booking.student_id, clerkId, pack },
        now,
        { strict: true }
      );
      const answer = checkMove({
        pack,
        session: { start, moved: booking.reschedule_count >= 1 },
        to: Date.parse(body.newStart),
        now,
        zone: zoneOr(body.timeZone),
        byTutor: false,
        latePass: state.latePass,
        moves: state.moves,
        others: othersOf(state, booking.id),
      });
      if (!answer.ok) return refuse(answer);
      verdict = answer;
    } else {
      verdict = checkMove({
        pack: null,
        session: { start, moved: false },
        to: Date.parse(body.newStart),
        now,
        zone: zoneOr(body.timeZone),
        byTutor: true,
        latePass: false,
        moves: [],
        others: [],
      }) as ChangeAllowed;
    }

    let calResp;
    try {
      calResp = await rescheduleBooking({
        calBookingUid: booking.cal_booking_uid,
        newStart: body.newStart,
        reason: body.reason,
      });
    } catch (err) {
      const isAdapter = err instanceof CalAdapterError;
      console.error("[api/bookings/reschedule] cal error:", isAdapter ? err.toString() : err);
      return calSays(err, "move");
    }

    // ─── Zoom: re-register the student on the NEW meeting ─────
    const calMeetingUrl = calResp.meetingUrl ?? null;
    const newZoomMeetingId = extractZoomMeetingId(calMeetingUrl);
    let newZoomJoinUrl: string | null = calMeetingUrl;
    if (newZoomMeetingId) {
      try {
        await enableMeetingRegistration(newZoomMeetingId);
        // the caller can be the tutor, so register against the student's own name and email
        const { data: student } = await db
          .from("users")
          .select("first_name, last_name, email")
          .eq("id", booking.student_id)
          .maybeSingle();
        if (student?.email) {
          const reg = await registerAttendee({
            meetingId: newZoomMeetingId,
            firstName: student.first_name || "Karman",
            lastName: student.last_name || "",
            email: student.email,
          });
          newZoomJoinUrl = reg.join_url;
        }
      } catch (zoomErr) {
        const isAdapter = zoomErr instanceof ZoomAdapterError;
        console.error(
          "[api/bookings/reschedule] zoom re-registration failed (falling back to Cal URL):",
          isAdapter ? zoomErr.toString() : zoomErr
        );
      }
    }

    const updated = await updateBooking(booking.id, {
      rescheduled_from: booking.scheduled_start,
      scheduled_start: calResp.start,
      scheduled_end: calResp.end,
      cal_booking_uid: calResp.uid || booking.cal_booking_uid,
      // the session's one move is the student's; a tutor's move leaves it
      reschedule_count: byTutor ? booking.reschedule_count : booking.reschedule_count + 1,
      cancelled_within_window: verdict.late,
      credit_forfeited: false,
      zoom_join_url: newZoomJoinUrl,
      zoom_meeting_id: newZoomMeetingId,
      zoom_start_url: null,
    });

    await recordChange(db, {
      bookingId: booking.id,
      studentId: booking.student_id,
      kind: "move",
      late: verdict.late,
      usedLatePass: verdict.usesPass,
      byTutor,
      fromStart: booking.scheduled_start,
      toStart: calResp.start,
      byUserId: callerUuid,
    });

    // sent here or from Cal's message, whichever is first (src/lib/bookings/emails.ts)
    try {
      const people = await loadBookingPeople(updated);
      if (people)
        await emailMoved(updated, people, zoneOr(body.timeZone), new Date(booking.scheduled_start));
    } catch (err) {
      console.error("[api/bookings/reschedule] move email failed:", err);
    }

    return NextResponse.json({ booking: shownBooking(updated) });
  } catch (err) {
    console.error("[api/bookings/reschedule] failed:", err);
    return say(500, SAY.broke);
  } finally {
    await dropLock(db, studentId, lock);
  }
}
