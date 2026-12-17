// POST /api/webhooks/tutor-zoom: Zoom says a tutor's session transcript is ready.
//
// For the tutors' Zoom app (each tutor's own account, src/lib/tutor-portal/zoom.ts), not Karman's
// own Zoom account, whose events go to /api/webhooks/zoom. Every request, Zoom's URL validation
// included, must carry a valid signature made with ZOOM_OAUTH_WEBHOOK_SECRET
// (src/lib/tutor-portal/zoom-webhook.ts answerWebhook). On recording.transcript_completed the
// transcript is fetched with that tutor's own token after answering (Zoom wants an answer within
// three seconds). With no secret set the route does nothing.
import { after, NextResponse } from "next/server";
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
  if (ready) after(() => onTranscriptReady(ready).catch(() => false));
  return NextResponse.json(answer.body, { status: answer.status });
}
