// POST /api/tutor/zoom/webhook: Zoom says a tutor's session transcript is ready.
//
// For the tutors' Zoom app (each tutor's own account, src/lib/tutor-portal/zoom.ts), not Karman's
// own Zoom account, whose events go to /api/webhooks/zoom. Answers Zoom's URL validation, checks
// every event's signature with ZOOM_OAUTH_WEBHOOK_SECRET, and on recording.transcript_completed
// fetches the transcript with that tutor's own token after answering (Zoom wants an answer within
// three seconds). With no secret set the route does nothing.
import { after, NextResponse } from "next/server";
import { onTranscriptReady } from "@/lib/tutor-portal/zoom";
import { signatureOk, validationAnswer } from "@/lib/tutor-portal/zoom-webhook";

export const runtime = "nodejs";

type Envelope = {
  event?: string;
  payload?: {
    plainToken?: string;
    object?: { host_id?: string; start_time?: string };
  };
};

export async function POST(req: Request) {
  const secret = process.env.ZOOM_OAUTH_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 404 });
  const raw = await req.text();
  let event: Envelope;
  try {
    event = JSON.parse(raw) as Envelope;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (event.event === "endpoint.url_validation") {
    const token = event.payload?.plainToken;
    return token
      ? NextResponse.json(validationAnswer(token, secret))
      : NextResponse.json({ error: "Missing plainToken" }, { status: 400 });
  }
  const ok = signatureOk({
    secret,
    signature: req.headers.get("x-zm-signature"),
    timestamp: req.headers.get("x-zm-request-timestamp"),
    body: raw,
  });
  if (!ok) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  const o = event.payload?.object;
  if (event.event === "recording.transcript_completed" && o?.host_id && o.start_time) {
    const found = { hostId: o.host_id, startTime: o.start_time };
    after(() => onTranscriptReady(found).catch(() => false));
  }
  return NextResponse.json({ received: true });
}
