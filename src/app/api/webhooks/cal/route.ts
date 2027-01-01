// ============================================================
// POST /api/webhooks/cal — Cal.com webhook handler
//
// Verifies HMAC-SHA256 signature against CAL_WEBHOOK_SECRET, then
// dispatches by triggerEvent. Idempotent — re-deliveries from
// Cal don't double-write or double-email (gated by
// confirmation_email_sent / cancellation_email_sent flags on
// the booking row).
//
// The booked, moved and canceled emails are sent by whichever of our own
// code and this handler gets there first, once (src/lib/bookings/emails.ts).
// ============================================================

import { NextResponse } from "next/server";
import { withWebhookInstrumentation } from "@/lib/observability/webhook";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { alertOnce } from "@/lib/billing/alerts";
import { decidedCancel } from "@/lib/bookings/cancel";
import { whoCanceled } from "@/lib/bookings/canceled-by";
import { cancelKey, heldBefore, moveKey, payKey } from "@/lib/bookings/pay-held";
import { lockHeld } from "@/lib/bookings/state";
import {
  emailBooked,
  emailCanceled,
  emailMoved,
  fullName,
  loadBookingPeople,
} from "@/lib/bookings/emails";
import { createAdminClient } from "@/lib/supabase/server";
import {
  findBookingByCalUid,
  isWithinCancellationWindow,
  shouldForfeitCredit,
  updateBooking,
} from "@/lib/supabase/queries/bookings";
import { extractZoomMeetingId } from "@/lib/integrations/zoom/url";
import { payAfter, payToHold } from "@/lib/tutor-pay/hold";
import { consumeTokenForBooking, releaseTokenFromBooking } from "@/lib/supabase/queries/tokens";

// node:crypto + Buffer require Node runtime, not Edge.
export const runtime = "nodejs";

interface CalAttendeePayload {
  email?: string;
  name?: string;
  timeZone?: string;
}

interface CalBookingPayload {
  uid: string;
  type?: string;
  title?: string;
  startTime?: string;
  endTime?: string;
  metadata?: Record<string, unknown>;
  location?: string;
  organizer?: { email?: string; name?: string };
  attendees?: CalAttendeePayload[];
  eventTypeId?: number;
  cancellationReason?: string;
  rescheduleReason?: string;
  /** On a cancel: the email of whoever canceled, when Cal says it. */
  cancelledBy?: string;
  /** On a move: the id the session had before. */
  rescheduleUid?: string;
}

interface CalWebhookEvent {
  triggerEvent: string;
  payload: CalBookingPayload;
  createdAt?: string;
}

function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  if (expected.length !== signature.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}

function resolveStudentTimeZone(payload: CalBookingPayload, studentEmail: string): string | null {
  const direct = payload.attendees?.find((a) => a.email === studentEmail)?.timeZone;
  if (direct) return direct;
  const first = payload.attendees?.[0]?.timeZone;
  if (first) return first;
  return null;
}

/** Tells the founder, or stops here when that could not even be written down: Cal then sends its message again. */
async function tell(...alert: Parameters<typeof alertOnce>): Promise<void> {
  if ((await alertOnce(...alert)) === false) throw new Error("the founder could not be told");
}

async function handle(req: Request): Promise<Response> {
  const secret = process.env.CAL_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[cal-webhook] CAL_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  const sig = req.headers.get("x-cal-signature-256");
  if (!sig) {
    return NextResponse.json({ error: "Missing signature" }, { status: 401 });
  }

  const raw = await req.text();
  if (!verifySignature(raw, sig, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: CalWebhookEvent;
  try {
    event = JSON.parse(raw) as CalWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const trigger = event.triggerEvent;
  const p = event.payload;
  const uid = p?.uid;
  if (!uid) {
    return NextResponse.json({ error: "Missing booking uid" }, { status: 400 });
  }

  // a moved session arrives under its new id, with the one we know in rescheduleUid
  const booking =
    (await findBookingByCalUid(uid)) ??
    (trigger === "BOOKING_RESCHEDULED" && p.rescheduleUid
      ? await findBookingByCalUid(p.rescheduleUid)
      : null);
  if (!booking) {
    // Out-of-band booking (created via Cal native UI, no metadata
    // we can use to attribute it). Acknowledge so Cal doesn't retry.
    console.warn(`[cal-webhook] ${trigger} for unknown booking uid=${uid}`);
    return NextResponse.json({ received: true, note: "unknown booking" });
  }

  const people = await loadBookingPeople(booking);
  if (!people) {
    console.error(
      `[cal-webhook] ${trigger}: missing student or tutor user for booking ${booking.id}`
    );
    return NextResponse.json({ received: true, note: "missing user records" });
  }

  const { student, tutor, parentEmails } = people;
  const tz = resolveStudentTimeZone(p, student.email);
  const studentFullName = fullName(student);
  const tutorName = fullName(tutor);

  try {
    switch (trigger) {
      case "BOOKING_CREATED": {
        // Refresh zoom_join_url from payload + extract meeting id
        // so the Zoom webhook (P5) can route attendance events.
        const joinUrl = booking.zoom_join_url ?? p.location ?? null;
        const zoomId = booking.zoom_meeting_id ?? extractZoomMeetingId(joinUrl);
        if ((!booking.zoom_join_url && joinUrl) || (!booking.zoom_meeting_id && zoomId)) {
          await updateBooking(booking.id, {
            zoom_join_url: joinUrl,
            zoom_meeting_id: zoomId,
          });
        }
        await emailBooked({ ...booking, zoom_join_url: joinUrl }, people, tz);
        break;
      }

      case "BOOKING_CANCELLED": {
        // Already cancelled by /api/bookings/cancel, which decided the window and the credit
        // (the late pass included): use its decision, for the tokens and for the email.
        // This can arrive before the site has marked the booking: the decision is then read from
        // where it was written down before Cal was told (src/lib/bookings/cancel.ts). With none,
        // the session was canceled on Cal itself.
        const decided =
          booking.status === "cancelled"
            ? {
                withinWindow: booking.cancelled_within_window === true,
                forfeit: booking.credit_forfeited,
              }
            : await decidedCancel(createAdminClient() as unknown as SupabaseClient, booking);
        const withinWindow =
          decided?.withinWindow ?? isWithinCancellationWindow(booking.scheduled_start);
        // On Cal itself the 24-hour rule holds for the student and their parents. A tutor's cancel never
        // costs the student, so when Cal says it was anyone else, or does not say, the hour goes back
        // and the founder is told of a late one, to look at it himself.
        const by = p.cancelledBy?.trim().toLowerCase();
        const byFamily =
          !!by && [student.email, ...parentEmails].some((email) => email.toLowerCase() === by);
        const forfeit =
          decided?.forfeit ?? (byFamily && shouldForfeitCredit(booking.plan_tier, withinWindow));
        const begun = Date.parse(booking.scheduled_start) <= Date.now();
        const who = by ? `Canceled by ${by}` : "Cal.com did not say who canceled";
        const lines = [
          `The session of ${booking.scheduled_start} was canceled on Cal.com ${
            begun
              ? "after it had begun."
              : withinWindow
                ? "with less than 24 hours to go."
                : "before it began."
          }`,
          forfeit ? `${who}, so the hour is used.` : `${who}, so the student kept the hour.`,
        ];
        const whose = `${studentFullName} with ${tutorName}`;
        const db = createAdminClient() as unknown as SupabaseClient;
        // before the booking is marked: once it is, Cal's second try no longer knows that it was canceled on Cal.
        // One with pay is told of below, with what became of the pay.
        if (!decided && withinWindow && !byFamily && !(await payToHold(db, booking.id)))
          await tell(cancelKey(booking.id), "late-cancel", {
            subject: `Late cancel on Cal.com: ${whose}`,
            lines,
          });
        if (booking.status !== "cancelled") {
          await updateBooking(booking.id, {
            status: "cancelled",
            cancelled_at: new Date().toISOString(),
            cancelled_within_window: withinWindow,
            credit_forfeited: forfeit,
          });
        }
        // Token resolution — idempotent. Cancel API route may have
        // already done this; that's fine, our update WHERE clauses
        // make this a no-op the second time.
        if (withinWindow && forfeit) {
          await consumeTokenForBooking({
            bookingId: booking.id,
            reason: "forfeited_within_window",
          });
        } else if (!forfeit) {
          await releaseTokenFromBooking(booking.id);
        }
        // whoever canceled it: pay a status made already waits for the founder
        // Cal may send one message twice: a hold the founder took off meanwhile stays off
        const again =
          booking.status === "cancelled" && (await heldBefore(db, cancelKey(booking.id)));
        const pay = await payAfter(db, booking.id, "canceled", again);
        if (pay)
          await tell(payKey(cancelKey(booking.id)), "pay-held", {
            subject: `Canceled after its status: ${whose}`,
            lines: [...lines, pay],
          });
        await emailCanceled(booking, people, tz, {
          late: withinWindow,
          forfeit,
          by: await whoCanceled(createAdminClient() as unknown as SupabaseClient, booking, {
            by,
            student: student.email,
            tutor: tutor.email,
            parents: parentEmails,
          }),
        });
        break;
      }

      case "BOOKING_RESCHEDULED": {
        const newStart = p.startTime ? new Date(p.startTime) : null;
        const newEnd = p.endTime ? new Date(p.endTime) : null;
        const oldStart = new Date(booking.scheduled_start);

        if (!newStart || !newEnd) break;
        // Cal gives a moved session a new id: kept, or every later message about it (and our own
        // cancel button) would look for a session that is gone. A move made on our site may already
        // be saved; then only the email is left to send, once (emails.ts).
        const isFreshChange = Math.abs(newStart.getTime() - oldStart.getTime()) > 1000;
        const change = {
          cal_booking_uid: uid,
          ...(isFreshChange
            ? {
                rescheduled_from: booking.scheduled_start,
                scheduled_start: newStart.toISOString(),
                scheduled_end: newEnd.toISOString(),
                zoom_join_url: p.location ?? booking.zoom_join_url,
                zoom_meeting_id: extractZoomMeetingId(p.location) ?? booking.zoom_meeting_id,
              }
            : {}),
        };
        // moved on Cal itself, where Karman's rule on late changes is not asked: the founder is told. A
        // move made on our site was allowed by the rule, and holds the student's lock until it is saved.
        const late =
          isFreshChange &&
          isWithinCancellationWindow(booking.scheduled_start) &&
          !(await lockHeld(createAdminClient() as unknown as SupabaseClient, booking.student_id));
        const db = createAdminClient() as unknown as SupabaseClient;
        const was = isFreshChange ? booking.scheduled_start : booking.rescheduled_from;
        const lines = [
          `The session of ${was} was moved on Cal.com${late ? " with less than 24 hours to go" : ""}, to ${newStart.toISOString()}.`,
          "Cal.com did not say who moved it. It did not use the student's one late change.",
        ];
        const whose = `${studentFullName} with ${tutorName}`;
        // before it is saved, as for a cancel
        if (late && !(await payToHold(db, booking.id, newStart)))
          await tell(moveKey(uid), "late-move", {
            subject: `Late move on Cal.com: ${whose}`,
            lines,
          });
        if (isFreshChange || booking.cal_booking_uid !== uid)
          await updateBooking(booking.id, change);
        // a status was sent, and the session is still to come: its pay waits
        const again = !isFreshChange && (await heldBefore(db, moveKey(uid)));
        const pay = await payAfter(db, booking.id, "moved", again);
        if (pay)
          await tell(payKey(moveKey(uid)), "pay-held", {
            subject: `Moved after its status: ${whose}`,
            lines: [...lines, pay],
          });
        if (was) await emailMoved({ ...booking, ...change }, people, tz, new Date(was));
        break;
      }

      case "MEETING_ENDED":
        // Attendance + completion is driven off Zoom's
        // meeting.ended event in P5, not Cal's. No-op here.
        break;

      default:
        console.log(`[cal-webhook] ignoring trigger=${trigger}`);
    }
  } catch (err) {
    console.error(`[cal-webhook] ${trigger} processing error:`, err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

// a throw outside the switch (the booking could not be read) answers 500, not 200: every step is safe
// to repeat, and a 200 would drop the event
export const POST = withWebhookInstrumentation("cal", handle, { retryOnError: true });
