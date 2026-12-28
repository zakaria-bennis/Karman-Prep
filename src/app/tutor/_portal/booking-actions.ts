"use server";

// ============================================================
// Server actions for the tutor's bookings.
//
// actionCancelSession: the tutor cancels one of their own Private
// sessions, from Schedule. It never costs the student: the hours go
// back (src/lib/bookings/rules.ts), and Cal emails both.
//
// pickCalEventTypeAction saves the tutor's choice from the
// dropdown shown after OAuth when keyword auto-match didn't find
// exactly one Karman event-type.
//
// All actions:
//   · Require the Karman tutor themself (tutorWriter): signed in, and not an admin only viewing.
//   · Validate the input via Zod.
//   · Re-fetch the tutor's event-types using their stored access
//     token so a client can't fabricate an event-type-id we'd
//     blindly trust — the picked id must exist in the tutor's
//     own Cal account.
// ============================================================

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { carryOutCancel } from "@/lib/bookings/cancel";
import { checkCancel } from "@/lib/bookings/rules";
import { dropLock, takeLock } from "@/lib/bookings/state";
import { findBookingById } from "@/lib/supabase/queries/bookings";
import { createAdminClient } from "@/lib/supabase/server";
import { ownsBooking, tutorWriter } from "@/lib/tutor-portal/access";
import type { Done } from "./actions";
import { getValidCalAccessToken, setCalEventType } from "@/lib/supabase/queries/cal-oauth";
import { listEventTypes } from "@/lib/integrations/cal/oauth";

const pickEventTypeSchema = z.object({
  eventTypeId: z.number().int().positive(),
});

export async function pickCalEventTypeAction(input: { eventTypeId: number }): Promise<void> {
  // the tutor themself: an admin only viewing as them changes nothing (before, this used the
  // admin's own sign-in, so the pick was saved to the admin's own calendar)
  const caller = await tutorWriter();
  if (typeof caller === "string") throw new Error(caller);
  if (caller.kind !== "staff") throw new Error("Forbidden");

  const parsed = pickEventTypeSchema.parse(input);
  const tutorUuid = caller.userId;

  const accessToken = await getValidCalAccessToken(tutorUuid);
  if (!accessToken) throw new Error("Your Cal connection expired. Connect again.");

  const eventTypes = await listEventTypes(accessToken);
  const target = eventTypes.find((ev) => ev.id === parsed.eventTypeId);
  if (!target) {
    throw new Error(
      "That event-type isn't in your Cal account anymore. Refresh the page and pick again."
    );
  }

  await setCalEventType({
    tutorUserId: tutorUuid,
    eventTypeId: target.id,
    eventTypeTitle: target.title,
  });
  revalidatePath("/tutor");
}

const cancelSchema = z.object({ bookingId: z.string().uuid() });

export async function actionCancelSession(input: z.infer<typeof cancelSchema>): Promise<Done> {
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That session wasn't found." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { bookingId } = parsed.data;
  const mine = await ownsBooking(caller, bookingId);
  if (!mine) return { ok: false, error: "This session isn't one of yours." };
  const failed = { ok: false as const, error: "That didn't cancel. Try again in a minute." };
  // one change at a time, as in /api/bookings: the session is read once no other is going through
  const db = createAdminClient() as unknown as SupabaseClient;
  const lock = await takeLock(db, mine.studentId);
  if (lock === "error") return failed;
  if (lock === "busy")
    return { ok: false, error: "Another change is going through. Please wait a few seconds." };
  try {
    const booking = await findBookingById(bookingId);
    if (!booking) return { ok: false, error: "That session wasn't found." };
    if (booking.status === "cancelled") return { ok: true, value: undefined };
    const start = Date.parse(booking.scheduled_start);
    const now = Date.now();
    if (booking.status !== "scheduled" || start <= now)
      return { ok: false, error: "This session has already begun." };
    const verdict = checkCancel({ start, now, byTutor: true, latePass: false });
    if (!verdict.ok) return failed;
    const done = await carryOutCancel(db, {
      booking,
      by: caller.userId,
      byTutor: true,
      late: verdict.late,
      usesPass: false,
    });
    if (!done.ok) {
      console.error("[tutor] cal did not cancel a session:", String(done.calendar));
      return { ok: false, error: "Your calendar didn't answer, so it's still booked. Try again." };
    }
    return { ok: true, value: undefined };
  } catch (e) {
    console.error("[tutor] a session was not canceled:", (e as Error)?.message ?? e);
    return failed;
  } finally {
    await dropLock(db, mine.studentId, lock);
  }
}
