import "server-only";
/*
 * Carrying out a cancel the rules have allowed (./rules.ts, checkCancel), for the student's route
 * (/api/bookings/cancel) and the tutor's Schedule (src/app/tutor/_portal/booking-actions.ts).
 *
 * Cal is told first, then the booking is marked. Cal answers with a webhook of its own, which can
 * arrive before the booking is marked: it then saw a session still booked, worked the cancel out for
 * itself, and could record a lost credit the site had decided not to take (a tutor's late cancel, or
 * the free late pass). So the decision is written down before Cal is told
 * (booking_cancellation_intents), and the webhook reads it (decidedCancel).
 *
 * The email goes out from here too, so nobody waits on Cal's message to hear of it: whichever is first
 * sends it, once (./emails.ts), and one that cannot go out is reported (./email-or-report.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { cancelBooking, CalAdapterError } from "@/lib/integrations/cal";
import { updateBooking, type BookingRow } from "@/lib/supabase/queries/bookings";
import { releaseTokenFromBooking } from "@/lib/supabase/queries/tokens";
import { roleOn } from "./canceled-by";
import { emailCanceled } from "./emails";
import { emailOrReport } from "./email-or-report";
import { holdAndTell } from "./pay-held";
import { recordChange } from "./state";

/** How long a decision stands while Cal is told. Past it, a cancel Cal reports was made on Cal. */
export const DECISION_MS = 10 * 60_000;

type Cancelled = { ok: true; booking: BookingRow } | { ok: false; calendar: unknown };

/** Throws when the decision could not be written down (Cal is then not told, and nothing was canceled) or
 *  the booking could not be marked. `calendar`: Cal refused or did not
 *  answer, nothing was canceled, and the session stays booked. */
export async function carryOutCancel(
  db: SupabaseClient,
  c: {
    booking: BookingRow;
    /** users.id of who cancels. */
    by: string;
    byTutor: boolean;
    late: boolean;
    usesPass: boolean;
    reason?: string;
    /** The student's own page, when it was they who pressed: for one whose time zone is not saved. */
    timeZone?: string | null;
  },
  now = Date.now()
): Promise<Cancelled> {
  const { booking } = c;
  let timeZone = c.timeZone ?? null;
  if (booking.cal_booking_uid) {
    // no cancel made here ever costs the credit: the pass and the refusals are the rules' price
    const { error } = await db.from("booking_cancellation_intents").upsert({
      booking_id: booking.id,
      actor_id: c.by,
      scheduled_start: booking.scheduled_start,
      within_window: c.late,
      credit_forfeited: false,
      created_at: new Date(now).toISOString(),
      applied_at: null,
    });
    if (error) throw new Error(`a cancel's decision could not be kept: ${error.message}`);
    try {
      const cal = await cancelBooking(booking.cal_booking_uid, c.reason);
      // where it was booked from
      timeZone ??= cal?.attendees?.[0]?.timeZone ?? null;
    } catch (err) {
      if (!alreadyGone(err)) return { ok: false, calendar: err };
      console.warn(`[bookings] ${booking.id} was already canceled on Cal: marking it here`);
    }
  }
  const at = new Date().toISOString();
  const updated = await updateBooking(booking.id, {
    status: "cancelled",
    cancelled_at: at,
    cancelled_within_window: c.late,
    credit_forfeited: false,
  });
  if (booking.cal_booking_uid)
    await db
      .from("booking_cancellation_intents")
      .update({ applied_at: at })
      .eq("booking_id", booking.id);
  // The hours go back on every allowed cancel; so does the token, if any. Idempotent.
  await releaseTokenFromBooking(booking.id).catch((err: unknown) =>
    console.error("[bookings] token release failed:", err)
  );
  await recordChange(db, {
    bookingId: booking.id,
    studentId: booking.student_id,
    kind: "cancel",
    late: c.late,
    usedLatePass: c.usesPass,
    byTutor: c.byTutor,
    fromStart: booking.scheduled_start,
    toStart: null,
    byUserId: c.by,
  });
  await holdAndTell(db, { ...booking, ...updated }, "canceled");
  const by = await roleOn(db, booking, c.by);
  await emailOrReport(booking, "canceled", (people) =>
    emailCanceled({ ...booking, ...updated }, people, timeZone, {
      late: c.late,
      forfeit: false,
      by,
    })
  );
  return { ok: true, booking: updated };
}

/** Cal's 400 "already cancelled": canceled there by hand, which is what was wanted. */
const alreadyGone = (err: unknown) =>
  err instanceof CalAdapterError &&
  err.statusCode === 400 &&
  /already (been )?cancell?ed/.test(JSON.stringify(err.body ?? "").toLowerCase());

/** What the site decided about the cancel Cal is reporting, or null when it decided nothing (the
 *  session was canceled on Cal itself). Throws when it cannot be read, so Cal sends its message again. */
export async function decidedCancel(
  db: SupabaseClient,
  booking: Pick<BookingRow, "id" | "scheduled_start">,
  now = Date.now()
): Promise<{ withinWindow: boolean; forfeit: boolean } | null> {
  const { data, error } = await db
    .from("booking_cancellation_intents")
    .select("scheduled_start, within_window, credit_forfeited, created_at")
    .eq("booking_id", booking.id)
    .maybeSingle();
  if (error) throw new Error(`a cancel's decision could not be read: ${error.message}`);
  const kept = data as {
    scheduled_start: string;
    within_window: boolean;
    credit_forfeited: boolean;
    created_at: string;
  } | null;
  if (!kept) return null;
  // for this very session (one moved since is another), and only while Cal was being told
  if (Date.parse(kept.scheduled_start) !== Date.parse(booking.scheduled_start)) return null;
  if (now - Date.parse(kept.created_at) > DECISION_MS) return null;
  return { withinWindow: kept.within_window, forfeit: kept.credit_forfeited };
}
