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
import { mailsOn } from "./post";
import { isStopped, stoppedBy } from "./stops";
import { SWITCHED, isMailId } from "./switches";

/** Whether an email that a session was booked or moved still has something to say. One canceled or moved while the
 *  email waited is not told of: the cancel or the move has an email of its own. Nor is one that has begun, or one
 *  whose email went out already. */
async function stillToSay(
  bookingId: string | null,
  start: Date,
  said?: "confirmation_email_sent"
): Promise<boolean> {
  if (start.getTime() <= Date.now()) return false;
  if (!bookingId) return true;
  const booking = await findBookingById(bookingId);
  return (
    booking?.status === "scheduled" &&
    Date.parse(booking.scheduled_start) === start.getTime() &&
    !(said && booking[said])
  );
}

/** It is out by now: a note that could not be kept must not send it a second time. */
async function noteSent(bookingId: string | null, note: Parameters<typeof updateBooking>[1]) {
  if (!bookingId) return;
  try {
    await updateBooking(bookingId, note);
  } catch (e) {
    console.error("[mail] sent, but the session does not say so", e);
  }
}

/** An email with a switch, tried again: its switch and the reader's own choice may have changed while it waited. */
async function stillWanted(payload: Record<string, unknown>): Promise<"yes" | "off" | "stopped"> {
  const id = String(payload.id ?? "");
  if (!isMailId(id)) return "yes";
  if (!(await mailsOn()).has(id)) return "off";
  if (!SWITCHED[id].stop) return "yes";
  const { data, error } = await untypedAdmin()
    .from("mail_log")
    .select("user_id")
    .eq("key", String(payload.key ?? ""))
    .maybeSingle();
  if (error) throw new Error(`mail log: ${error.message}`);
  const reader = (data as { user_id: string | null } | null)?.user_id;
  return reader && isStopped(await stoppedBy(reader), id) ? "stopped" : "yes";
}

/** What became of it: "over" when its session was canceled, moved or held since; "off" when its switch is off now;
 *  "stopped" when the reader stopped these emails. */
export type Went = "sent" | "over" | "off" | "stopped";

/** Throws when it did not go. */
export async function sendWaiting(
  row: Pick<FailedEmailRow, "kind" | "payload" | "booking_id" | "created_at">
): Promise<Went> {
  switch (row.kind) {
    case "booking_confirmation": {
      const args = deserializeEmailArgs(row.payload, ["start", "end"]) as unknown as Parameters<
        typeof sendBookingConfirmation
      >[0];
      if (!(await stillToSay(row.booking_id, args.start, "confirmation_email_sent"))) return "over";
      await sendBookingConfirmation(args);
      await noteSent(row.booking_id, { confirmation_email_sent: true });
      break;
    }
    case "booking_cancellation": {
      const args = deserializeEmailArgs(row.payload, ["start", "end"]) as unknown as Parameters<
        typeof sendBookingCancellation
      >[0];
      if (args.start.getTime() <= Date.now()) return "over";
      await sendBookingCancellation(args);
      await noteSent(row.booking_id, { cancellation_email_sent: true });
      break;
    }
    case "mail": {
      const wanted = await stillWanted(row.payload);
      if (wanted !== "yes") return wanted;
      if (!(await sendAgain(row.payload, row.created_at))) return "over";
      break;
    }
    case "booking_reschedule": {
      const args = deserializeEmailArgs(row.payload, [
        "start",
        "end",
        "oldStart",
      ]) as unknown as Parameters<typeof sendBookingReschedule>[0];
      if (!(await stillToSay(row.booking_id, args.start))) return "over";
      await sendBookingReschedule(args);
      // No *_email_sent flag on bookings for reschedule — the
      // webhook's start-time freshness check handles dedupe.
      break;
    }
  }
  return "sent";
}

/** The job leaves one he is sending alone for this long; after it, one that was cut off is the job's again. */
const HIS_TURN_MS = 10 * 60_000;
/** One more no and it is given up again, so it comes back to him with the new reason. */
const LAST_TRY = 4;

export type SentAgain = Went | "gone" | { failed: string };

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
  let went: Went;
  try {
    went = await sendWaiting(row);
  } catch (e) {
    await recordFailedEmailRetryOutcome({ id, priorAttempts: LAST_TRY, error: e });
    return { failed: e instanceof Error ? e.message : String(e) };
  }
  await markFailedEmailSucceeded(id);
  return went;
}
