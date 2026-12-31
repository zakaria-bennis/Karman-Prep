// ============================================================
// POST /api/cron/retry-failed-emails
//
// Drains the failed_emails queue. Picks the oldest rows whose
// next_attempt_at has passed, dispatches by `kind`, and either
// marks the row succeeded (+ updates the booking's *_email_sent
// flag) or records the failure + backs off (or gives up).
//
// Auth: same Bearer token (`CRON_SECRET`) as the other crons.
// Schedule: every 5 minutes via Cloudflare Worker cron (paired with
// the existing ingest-csv-inbox slot — both are short, idempotent,
// and read tiny batches).
//
// The same tick also runs the parent daily email (src/lib/parent/
// daily-email-run.ts): it only works on the first tick of each half
// hour, and it is a dry run (counts logged, nothing sent or written)
// unless DAILY_PARENT_EMAIL=on. It sends the student's daily email
// (src/lib/student-email, off unless STUDENT_DAILY_EMAIL=on). It also runs the instant parent
// alerts (hourly, a dry run unless PARENT_ALERTS=on) and the message
// assistant's catch-up (off unless MESSAGE_ASSISTANT=on; it drafts,
// never sends), and brings outside tutors' own calendars up to date
// (src/lib/tutor-calendar: nothing at all until one is set up).
// ============================================================

import { NextResponse } from "next/server";
import {
  deserializeEmailArgs,
  listPendingFailedEmails,
  markFailedEmailSucceeded,
  recordFailedEmailRetryOutcome,
} from "@/lib/integrations/resend/email-queue";
import {
  sendBookingCancellation,
  sendBookingConfirmation,
  sendBookingReschedule,
} from "@/lib/integrations/resend/booking-emails";
import { findBookingById, updateBooking } from "@/lib/supabase/queries/bookings";
import { withCronInstrumentation } from "@/lib/observability/cron";
import { fromOurCron } from "@/lib/security/cron-secret";
import { runDailyParentEmailsNow } from "@/lib/parent/daily-email-cron";
import { runStudentEmailsNow } from "@/lib/student-email/cron";
import { runParentAlertsNow } from "@/lib/parent/alerts-cron";
import { runAssistantSweepNow } from "@/lib/message-assistant/sweep-cron";
import { sendAgain } from "@/lib/mail/again";
import { runMails } from "@/lib/mail/runs/run";
import { runDueCalendars } from "@/lib/tutor-calendar/sync";
import { runIntegrityJobNow } from "@/lib/integrity/job";

export const runtime = "nodejs";

const BATCH_SIZE = 20;
/** The most the last two jobs may hold this request (their own runs stop at 15 seconds). */
const LAST_LIMIT_MS = 20_000;

export const POST = withCronInstrumentation("retry-failed-emails", async (req: Request) => {
  if (!fromOurCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Never throws; a dry run unless DAILY_PARENT_EMAIL=on.
  await runDailyParentEmailsNow();
  // Never throws; off unless STUDENT_DAILY_EMAIL=on.
  await runStudentEmailsNow();
  // Never throw: a dry run unless PARENT_ALERTS=on; off unless MESSAGE_ASSISTANT=on.
  await Promise.all([runParentAlertsNow(), runAssistantSweepNow()]);

  const counts = await retryFailedEmails();
  // Last, and never longer than their own limit: the emails switched on in Admin, Emails (it never
  // throws and stops itself sooner), and the dishonesty results, only
  // from 07:00 to 09:00 UTC and not at all while its switch is off, and the tutors' calendars. A database call that never
  // answers stops waiting here; the emails above are already done.
  let limit: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.all([runMails(), runIntegrityJobNow(), runDueCalendars()]),
    new Promise((done) => (limit = setTimeout(done, LAST_LIMIT_MS))),
  ]);
  clearTimeout(limit);
  return NextResponse.json(counts);
});

/** Whether the session an email names is still booked at the time it gives. One canceled or moved while
 *  the email waited is not told of: the cancel or the move has an email of its own, so this one is done. */
async function stillBookedAt(bookingId: string | null, start: Date): Promise<boolean> {
  if (!bookingId) return true;
  const booking = await findBookingById(bookingId);
  return booking?.status === "scheduled" && Date.parse(booking.scheduled_start) === start.getTime();
}

async function retryFailedEmails() {
  const pending = await listPendingFailedEmails(BATCH_SIZE);
  if (pending.length === 0) return { processed: 0, succeeded: 0, failed: 0, gaveUp: 0 };

  let succeeded = 0;
  let failed = 0;
  let gaveUp = 0;

  for (const row of pending) {
    try {
      switch (row.kind) {
        case "booking_confirmation": {
          const args = deserializeEmailArgs(row.payload, ["start", "end"]) as unknown as Parameters<
            typeof sendBookingConfirmation
          >[0];
          if (!(await stillBookedAt(row.booking_id, args.start))) break;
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
          if (!(await stillBookedAt(row.booking_id, args.start))) break;
          await sendBookingReschedule(args);
          // No *_email_sent flag on bookings for reschedule — the
          // webhook's start-time freshness check handles dedupe.
          break;
        }
      }
      await markFailedEmailSucceeded(row.id);
      succeeded += 1;
    } catch (err) {
      console.error(`[cron/retry-failed-emails] retry failed for row ${row.id}:`, err);
      await recordFailedEmailRetryOutcome({
        id: row.id,
        priorAttempts: row.attempts,
        error: err,
      });
      // Was this the attempt that crossed the give-up threshold?
      // recordFailedEmailRetryOutcome handles the set; here we just
      // tally for the response.
      const nextAttempts = row.attempts + 1;
      // MAX_ATTEMPTS is 5 (see email-queue.ts); kept in sync with
      // BACKOFF_MS.length.
      if (nextAttempts >= 5) gaveUp += 1;
      else failed += 1;
    }
  }

  return { processed: pending.length, succeeded, failed, gaveUp };
}
