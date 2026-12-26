// ============================================================
// POST /api/webhooks/zoom — Zoom webhook handler
//
// Three things this route does:
//   1. Verifies the signature on every request, the URL validation
//      included, using ZOOM_WEBHOOK_SECRET (src/lib/tutor-portal/
//      zoom-webhook.ts, which the tutor Zoom webhook uses too).
//   2. Handles the URL validation challenge Zoom fires once
//      when you save a webhook subscription. Without responding
//      correctly, Zoom never activates the subscription.
//   3. Dispatches:
//        meeting.participant_joined → append join to attendance_log
//        meeting.participant_left   → close interval, accumulate
//        meeting.ended              → close open joins, finalize
//                                     each booking to completed/no_show
// ============================================================

import { NextResponse } from "next/server";
import type { ZoomWebhookEnvelope } from "@/lib/integrations/zoom/types";
import { withWebhookInstrumentation } from "@/lib/observability/webhook";
import {
  finalizeAttendanceForMeeting,
  findBookingForParticipant,
  recordParticipantJoin,
  recordParticipantLeave,
} from "@/lib/supabase/queries/attendance";
import { PLAIN_TOKEN, signatureOk, validationAnswer } from "@/lib/tutor-portal/zoom-webhook";

export const runtime = "nodejs";

export const POST = withWebhookInstrumentation("zoom", async (req: Request) => {
  const secret = process.env.ZOOM_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[zoom-webhook] ZOOM_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  const raw = await req.text();

  // 1. Every request is checked against its signature first, the URL validation included, and one
  //    older than five minutes is refused. (Before 2026-12-10 the validation was answered unsigned:
  //    asked to "validate" the text "v0:<time>:<body>", the route handed back a valid signature for
  //    a forged event.)
  const signed = signatureOk({
    secret,
    signature: req.headers.get("x-zm-signature"),
    timestamp: req.headers.get("x-zm-request-timestamp"),
    body: raw,
  });
  if (!signed) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  let event: ZoomWebhookEnvelope;
  try {
    event = JSON.parse(raw) as ZoomWebhookEnvelope;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // 2. URL validation challenge: answer with the HMAC of a plain token only.
  if (event.event === "endpoint.url_validation") {
    const plainToken = event.payload?.plainToken;
    if (typeof plainToken !== "string" || !PLAIN_TOKEN.test(plainToken)) {
      return NextResponse.json({ error: "Bad plainToken" }, { status: 400 });
    }
    return NextResponse.json(validationAnswer(plainToken, secret));
  }

  // 3. Dispatch.
  const obj = event.payload?.object;
  if (!obj) {
    // Some events have no object — ignore.
    return NextResponse.json({ received: true });
  }

  const meetingId = String(obj.id);
  if (!meetingId) {
    return NextResponse.json({ received: true, note: "no meeting id" });
  }

  try {
    switch (event.event) {
      case "meeting.participant_joined": {
        const p = obj.participant;
        if (!p?.join_time) {
          return NextResponse.json({ received: true, note: "no join_time" });
        }
        // Pass the participant's Zoom display name as a fallback —
        // findBookingForParticipant uses it to resolve cohort joins
        // when the email doesn't match (e.g. student joined from a
        // school or family account). See audit #11.
        const match = await findBookingForParticipant(meetingId, p.email, p.user_name);
        if (!match) {
          console.warn(
            // a child's name and email stay out of the logs
            `[zoom-webhook] participant_joined: no booking match for meeting=${meetingId} email=${p.email ? "given" : "none"} name=${p.user_name ? "given" : "none"}`
          );
          return NextResponse.json({ received: true, note: "no matching booking" });
        }
        if (match.matchedBy !== "email" && match.matchedBy !== "single-booking") {
          console.log(
            `[zoom-webhook] participant_joined: matched by ${match.matchedBy} (booking=${match.bookingId})`
          );
        }
        await recordParticipantJoin({
          bookingId: match.bookingId,
          studentId: match.studentId,
          zoomMeetingId: meetingId,
          joinTime: p.join_time,
        });
        break;
      }

      case "meeting.participant_left": {
        const p = obj.participant;
        if (!p?.leave_time) {
          return NextResponse.json({ received: true, note: "no leave_time" });
        }
        const match = await findBookingForParticipant(meetingId, p.email, p.user_name);
        if (!match) {
          console.warn(
            // a child's name and email stay out of the logs
            `[zoom-webhook] participant_left: no booking match for meeting=${meetingId} email=${p.email ? "given" : "none"} name=${p.user_name ? "given" : "none"}`
          );
          return NextResponse.json({ received: true, note: "no matching booking" });
        }
        await recordParticipantLeave({
          bookingId: match.bookingId,
          studentId: match.studentId,
          leaveTime: p.leave_time,
        });
        break;
      }

      case "meeting.ended": {
        // Use the explicit end_time if Zoom sent one, else now.
        const endTime = obj.end_time ?? new Date().toISOString();
        await finalizeAttendanceForMeeting({ zoomMeetingId: meetingId, endTime });
        break;
      }

      default:
        // Unhandled events (meeting.started, etc.) — ack so Zoom
        // doesn't retry. We may add more handlers later.
        console.log(`[zoom-webhook] ignoring event=${event.event}`);
    }
  } catch (err) {
    console.error(`[zoom-webhook] ${event.event} processing error:`, err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
});
