// ============================================================
// POST /api/bookings/reschedule
//
// Moves a booking to a new start time, by the student or a parent
// connected to them. A Karman tutor asks Karman instead, and only the
// founder moves it (src/lib/bookings/move-asks.ts).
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
// The move itself is src/lib/bookings/move.ts.
// ============================================================

import { clerkIdOf, isParentOf } from "@/lib/bookings/family";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { carryOutMove } from "@/lib/bookings/move";
import { createAdminClient } from "@/lib/supabase/server";
import {
  findBookingById,
  getActiveSubscription,
  getUserUuidByClerkId,
} from "@/lib/supabase/queries/bookings";
import { checkMove, isPack, refusal, zoneOr, type Pack } from "@/lib/bookings/rules";
import {
  dropLock,
  loadStudentBookings,
  othersOf,
  takeLock,
  type BookingLock,
} from "@/lib/bookings/state";
import { teachesThen } from "@/lib/bookings/teaches";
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
  const byStudent = callerUuid === found.student_id;
  if (!byStudent && !(await isParentOf(db, callerUuid, found.student_id)))
    return callerUuid === found.tutor_id ? say(403, SAY.askKarman) : say(403, SAY.forbidden);
  // the plan and the hours are the student's, whoever is asking
  const clerkId = byStudent ? userId : await clerkIdOf(db, found.student_id);
  if (!clerkId) return say(404, SAY.account);

  // the Schedule is for Private sessions; anything else is moved by Karman
  if (found.plan_tier !== "private") return say(403, SAY.tutorOnly);
  const sub = await getActiveSubscription(clerkId);
  // the hours held, though another plan (a Cohort seat) may stand above them
  const pack: Pack | null = sub?.planIds.find(isPack) ?? null;
  if (!pack) return refuse(refusal("plan"));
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
    const now = Date.now();
    const zone = zoneOr(body.timeZone);
    const state = await loadStudentBookings(
      db,
      { studentUuid: booking.student_id, clerkId, pack },
      now,
      { strict: true }
    );
    const verdict = checkMove({
      pack,
      session: { start, moved: booking.reschedule_count >= 1 },
      to: Date.parse(body.newStart),
      now,
      zone,
      byTutor: false,
      latePass: state.latePass,
      moves: state.moves,
      others: othersOf(state, booking.id),
    });
    if (!verdict.ok) return refuse(verdict);
    const minutes = (Date.parse(booking.scheduled_end) - start) / 60_000;
    if (await teachesThen(db, booking.tutor_id, Date.parse(body.newStart), minutes))
      return say(409, SAY.taken);
    const done = await carryOutMove(db, {
      booking: { ...booking, cal_booking_uid: booking.cal_booking_uid },
      newStart: body.newStart,
      by: callerUuid,
      byKarman: false,
      late: verdict.late,
      usesPass: verdict.usesPass,
      zone,
      reason: body.reason,
    });
    if (!done.ok) return calSays(done.calendar, "move");
    return NextResponse.json({ booking: shownBooking(done.booking) });
  } catch (err) {
    console.error("[api/bookings/reschedule] failed:", err);
    return say(500, SAY.broke);
  } finally {
    await dropLock(db, studentId, lock);
  }
}
