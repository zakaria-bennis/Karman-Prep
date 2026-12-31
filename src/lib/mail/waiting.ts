import "server-only";
/*
 * An email in the queue of ones that did not go (failed_emails), sent once more: by the job that tries every five
 * minutes, and by the founder's Send again on Today and in Settings once those tries are over.
 */
import {
  deserializeEmailArgs,
  markFailedEmailSucceeded,
  recordFailedEmailRetryOutcome,
  type FailedEmailRow,
} from "@/lib/integrations/resend/email-queue";
import {
  sendBookingCancellation,
  sendBookingConfirmation,
  sendBookingReschedule,
} from "@/lib/integrations/resend/booking-emails";
import { untypedAdmin } from "@/lib/school/db";
import { findBookingById, updateBooking } from "@/lib/supabase/queries/bookings";
import { sendAgain } from "./again";

/** Whether the session an email names is still booked at the time it gives. One canceled or moved while
 *  the email waited is not told of: the cancel or the move has an email of its own, so this one is done. */
async function stillBookedAt(bookingId: string | null, start: Date): Promise<boolean> {
  if (!bookingId) return true;
  const booking = await findBookingById(bookingId);
  return booking?.status === "scheduled" && Date.parse(booking.scheduled_start) === start.getTime();
}

/** Throws when it did not go. False when there was nothing left to say: its session was canceled or moved since. */
export async function sendWaiting(
  row: Pick<FailedEmailRow, "kind" | "payload" | "booking_id" | "created_at">
): Promise<boolean> {
  switch (row.kind) {
    case "booking_confirmation": {
      const args = deserializeEmailArgs(row.payload, ["start", "end"]) as unknown as Parameters<
        typeof sendBookingConfirmation
      >[0];
      if (!(await stillBookedAt(row.booking_id, args.start))) return false;
      await sendBookingConfirmation(args);
      if (row.booking_id) {
        await updateBooking(row.booking_id, { confirmation_email_sent: true });
      }
      break;
    }
    case "booking_cancellation": {
      const args = deserializeEmailArgs(row.payload, ["start", "end"]) as unknown as Parameters<
        typeof sendBookingCancellation
      >[0];
      await sendBookingCancellation(args);
      if (row.booking_id) {
        await updateBooking(row.booking_id, { cancellation_email_sent: true });
      }
      break;
    }
    case "mail":
      await sendAgain(row.payload, row.created_at);
      break;
    case "booking_reschedule": {
      const args = deserializeEmailArgs(row.payload, [
        "start",
        "end",
        "oldStart",
      ]) as unknown as Parameters<typeof sendBookingReschedule>[0];
      if (!(await stillBookedAt(row.booking_id, args.start))) return false;
      await sendBookingReschedule(args);
      // No *_email_sent flag on bookings for reschedule — the
      // webhook's start-time freshness check handles dedupe.
      break;
    }
  }
  return true;
}

/** The job leaves one he is sending alone for this long; after it, one that was cut off is the job's again. */
const HIS_TURN_MS = 10 * 60_000;
/** One more no and it is given up again, so it comes back to him with the new reason. */
const LAST_TRY = 4;

export type SentAgain = "sent" | "over" | "gone" | { failed: string };

/** He pressed Send again. The row is taken first, so two presses cannot both send it. */
export async function sendGivenUp(id: string): Promise<SentAgain> {
  const { data, error } = await untypedAdmin()
    .from("failed_emails")
    .update({
      given_up_at: null,
      attempts: LAST_TRY,
      next_attempt_at: new Date(Date.now() + HIS_TURN_MS).toISOString(),
    })
    .eq("id", id)
    .not("given_up_at", "is", null)
    .is("succeeded_at", null)
    .select("*")
    .maybeSingle();
  // 23505: the same email is already in the queue under a newer row
  if (error && error.code !== "23505") throw new Error(error.message);
  const row = data as FailedEmailRow | null;
  if (!row) return "gone";
  let went: boolean;
  try {
    went = await sendWaiting(row);
  } catch (e) {
    await recordFailedEmailRetryOutcome({ id, priorAttempts: LAST_TRY, error: e });
    return { failed: e instanceof Error ? e.message : String(e) };
  }
  await markFailedEmailSucceeded(id);
  return went ? "sent" : "over";
}
