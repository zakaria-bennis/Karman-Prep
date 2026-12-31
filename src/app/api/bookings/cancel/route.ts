// ============================================================
// POST /api/bookings/cancel
//
// Cancels a booking, by the student, a parent connected to them, or
// their tutor.
//
// A student's cancel (a parent's is the same) follows the Schedule's rules (src/lib/bookings/rules.ts):
//   · with more than 24 hours to go it is free and the hours go back,
//   · with less, it spends the package's one free late pass and the hours
//     still go back,
//   · with the pass spent it is refused: the session stays booked and
//     counts as used (the page tells the student to message the tutor,
//     who can still cancel it at no cost).
//   · with no package any more (it was refunded) a session still booked can always be canceled:
//     there are no hours to give back and no late pass to spend.
// A tutor's cancel never costs the student: the hours always go back.
// Every allowed cancel returns the session's token, if it holds one.
//
// The email goes out from here (src/lib/bookings/cancel.ts), or from
// Cal's message about the same cancel, whichever is first, and once.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import {
  findBookingById,
  getActiveSubscription,
  getUserUuidByClerkId,
} from "@/lib/supabase/queries/bookings";
import { carryOutCancel } from "@/lib/bookings/cancel";
import { clerkIdOf, isParentOf } from "@/lib/bookings/family";
import { isTimeZone } from "@/lib/parent/daily-email-schedule";
import { checkCancel, isPack, type Pack } from "@/lib/bookings/rules";
import { dropLock, loadStudentBookings, takeLock, type BookingLock } from "@/lib/bookings/state";
import { already, calSays, refuse, say, SAY, shownBooking } from "../replies";
import { cancelBookingBodySchema } from "../schemas";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return say(401, SAY.signIn);

  const parsed = cancelBookingBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return say(400, SAY.body, { issues: parsed.error.issues });
  const body = parsed.data;

  const found = await findBookingById(body.bookingId);
  if (!found) return say(404, SAY.notFound);
  if (found.status !== "scheduled") return already(found.status);

  // Ownership: only the student, their parent or the tutor on the booking may cancel.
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
    if (found.plan_tier !== "private") return say(403, SAY.tutorOnly);
    const sub = await getActiveSubscription(clerkId);
    // the hours held, though another plan (a Cohort seat) may stand above them
    pack = sub?.planIds.find(isPack) ?? null;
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
    // held, and on its way to being paid: its hour is used
    if (booking.recap_email_sent) return say(409, SAY.reported);
    const start = Date.parse(booking.scheduled_start);
    const now = Date.now();
    const latePass = pack
      ? (
          await loadStudentBookings(db, { studentUuid: booking.student_id, clerkId, pack }, now, {
            strict: true,
          })
        ).latePass
      : true;
    const verdict = checkCancel({ start, now, byTutor, latePass });
    if (!verdict.ok) return refuse(verdict);

    // Cal first, then the booking; its row stays 'scheduled' when Cal fails
    // (src/lib/bookings/cancel.ts).
    const done = await carryOutCancel(db, {
      booking,
      by: callerUuid,
      byTutor,
      late: verdict.late,
      usesPass: pack !== null && verdict.usesPass,
      reason: body.reason,
      timeZone: byStudent && isTimeZone(body.timeZone) ? body.timeZone : null,
    });
    if (!done.ok) {
      console.error("[api/bookings/cancel] cal error:", String(done.calendar));
      return calSays(done.calendar, "cancel");
    }
    return NextResponse.json({ booking: shownBooking(done.booking) });
  } catch (err) {
    console.error("[api/bookings/cancel] failed:", err);
    return say(500, SAY.broke);
  } finally {
    await dropLock(db, studentId, lock);
  }
}
