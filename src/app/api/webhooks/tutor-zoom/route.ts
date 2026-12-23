// POST /api/webhooks/tutor-zoom: Zoom says a tutor's session transcript is ready.
//
// For the tutors' Zoom app (each tutor's own account, src/lib/tutor-portal/zoom.ts), not Karman's
// own Zoom account, whose events go to /api/webhooks/zoom. Every request, Zoom's URL validation
// included, must carry a valid signature made with ZOOM_OAUTH_WEBHOOK_SECRET
// (src/lib/tutor-portal/zoom-webhook.ts answerWebhook). On recording.transcript_completed the
// transcript is fetched with that tutor's own token after answering (Zoom wants an answer within
// three seconds). A 1:1 session's or a class's is then read for what it shows about each student
// (src/lib/student-memory/read-session.ts), and a 1:1 session's status is drafted from it and kept for the
// tutor to review (src/lib/tutor-portal/status-server.ts draftForBooking). Nothing is sent. What this
// misses, the hourly job picks up. With no secret set the route does nothing.
import { after, NextResponse } from "next/server";
import { readWaiting } from "@/lib/student-memory/read-session";
import { tutorById } from "@/lib/tutor-portal/access";
import { ownSessionOfRecording } from "@/lib/tutor-portal/own-sessions";
import { writeOwnStatus } from "@/lib/tutor-portal/own-status";
import { draftForBooking } from "@/lib/tutor-portal/status-server";
import { onTranscriptReady } from "@/lib/tutor-portal/zoom";
import { answerWebhook } from "@/lib/tutor-portal/zoom-webhook";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const secret = process.env.ZOOM_OAUTH_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 404 });
  const answer = answerWebhook({
    secret,
    raw: await req.text(),
    signature: req.headers.get("x-zm-signature"),
    timestamp: req.headers.get("x-zm-request-timestamp"),
  });
  const ready = answer.transcript;
  if (ready)
    after(async () => {
      try {
        // an outside tutor's own session, else a Karman booking
        const own = await ownSessionOfRecording(ready);
        const tutor = own && (await tutorById(own.tutorUserId));
        if (tutor) {
          if (!(await writeOwnStatus(tutor, own.sessionId)))
            console.warn("[tutor-zoom] an outside session's status wasn't written");
          return;
        }
        const kept = await onTranscriptReady(ready);
        if (!kept) return;
        // read first: the status names what the transcript says was taught
        await readWaiting();
        if (kept.bookingId && !(await draftForBooking(kept.tutorUserId, kept.bookingId)))
          console.warn("[tutor-zoom] transcript kept, but the status draft wasn't written");
      } catch (e) {
        console.error("[tutor-zoom] transcript or draft failed", e);
      }
    });
  return NextResponse.json(answer.body, { status: answer.status });
}
