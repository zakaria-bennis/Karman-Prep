// Zoom's webhook checks, from Zoom's webhook docs (https://developers.zoom.us/docs/api/webhooks/):
//   endpoint.url_validation   answer { plainToken, encryptedToken }, where encryptedToken is the hex
//                             HMAC SHA-256 of plainToken keyed with the app's secret token
//   every event               header x-zm-signature = "v0=" + hex HMAC SHA-256 of
//                             "v0:{x-zm-request-timestamp}:{raw body}", keyed with the secret token
//   app_deauthorized          a tutor removed the app in Zoom, so what we keep to reach it has to go
//                             (https://developers.zoom.us/docs/integrations/oauth/, Deauthorization)
// Events older than five minutes are refused, so a captured request cannot be replayed later.
import { createHmac, timingSafeEqual } from "node:crypto";

const hmac = (secret: string, text: string) =>
  createHmac("sha256", secret).update(text).digest("hex");

export function validationAnswer(plainToken: string, secret: string) {
  return { plainToken, encryptedToken: hmac(secret, plainToken) };
}

export function signatureOk(input: {
  secret: string;
  signature: string | null;
  timestamp: string | null;
  body: string;
  nowMs?: number;
}): boolean {
  const { secret, signature, timestamp, body } = input;
  if (!signature || !timestamp || !/^\d+$/.test(timestamp)) return false;
  const ts = Number(timestamp);
  // Zoom sends seconds; allow milliseconds too
  const ms = ts > 1e12 ? ts : ts * 1000;
  if (Math.abs((input.nowMs ?? Date.now()) - ms) > 5 * 60_000) return false;
  const expected = Buffer.from(`v0=${hmac(secret, `v0:${timestamp}:${body}`)}`);
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Zoom's validation tokens are short and plain; anything else (such as "v0:<time>:<body>", which
 *  would make the answer a valid signature for a forged event) is refused. */
export const PLAIN_TOKEN = /^[A-Za-z0-9_-]{8,64}$/;

export type WebhookAnswer =
  | { status: number; body: Record<string, unknown>; transcript?: undefined; removed?: string }
  | {
      status: 200;
      body: { received: true };
      transcript: { hostId: string; startTime: string };
      removed?: undefined;
    };

/** Every request is checked against its signature first, the URL validation included; only then is
 *  it answered. A ready transcript, or the Zoom user who removed the app, is handed back for the route to act
 *  on after answering. */
export function answerWebhook(input: {
  secret: string;
  raw: string;
  signature: string | null;
  timestamp: string | null;
  nowMs?: number;
}): WebhookAnswer {
  const { secret, raw } = input;
  if (!signatureOk({ ...input, body: raw }))
    return { status: 401, body: { error: "Invalid signature" } };
  let event: {
    event?: string;
    payload?: {
      plainToken?: unknown;
      user_id?: unknown;
      object?: { host_id?: unknown; start_time?: unknown };
    };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return { status: 400, body: { error: "Invalid JSON" } };
  }
  if (event.event === "endpoint.url_validation") {
    const token = event.payload?.plainToken;
    return typeof token === "string" && PLAIN_TOKEN.test(token)
      ? { status: 200, body: validationAnswer(token, secret) }
      : { status: 400, body: { error: "Bad plainToken" } };
  }
  if (event.event === "app_deauthorized" && typeof event.payload?.user_id === "string")
    return { status: 200, body: { received: true }, removed: event.payload.user_id };
  const o = event.payload?.object;
  if (
    event.event === "recording.transcript_completed" &&
    typeof o?.host_id === "string" &&
    typeof o.start_time === "string"
  )
    return {
      status: 200,
      body: { received: true },
      transcript: { hostId: o.host_id, startTime: o.start_time },
    };
  return { status: 200, body: { received: true } };
}
