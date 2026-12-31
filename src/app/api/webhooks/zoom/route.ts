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
//   3. Keeps who came into a session's room, left it or waited at
//      its door (src/lib/attendance/record.ts).
// ============================================================

import { NextResponse } from "next/server";
import type { ZoomWebhookEnvelope } from "@/lib/integrations/zoom/types";
import { withWebhookInstrumentation } from "@/lib/observability/webhook";
import { keepVisit, readsEvent } from "@/lib/attendance/record";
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

  // 3. Keep who came, left or waited. What becomes of the session is decided once it is over.
  const obj = event.payload?.object;
  if (!obj?.id || !readsEvent(event.event)) return NextResponse.json({ received: true });
  try {
    const sessions = await keepVisit(event.event, obj, event.event_ts ?? Date.now());
    return NextResponse.json({ received: true, sessions });
  } catch (err) {
    // Zoom sends it again; a message kept twice is one row
    console.error(`[zoom-webhook] ${event.event} was not kept:`, (err as Error).message);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
});
