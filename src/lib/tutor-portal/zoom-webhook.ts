// Zoom's webhook checks, from Zoom's webhook docs (https://developers.zoom.us/docs/api/webhooks/):
//   endpoint.url_validation   answer { plainToken, encryptedToken }, where encryptedToken is the hex
//                             HMAC SHA-256 of plainToken keyed with the app's secret token
//   every event               header x-zm-signature = "v0=" + hex HMAC SHA-256 of
//                             "v0:{x-zm-request-timestamp}:{raw body}", keyed with the secret token
//   app_deauthorized          a tutor removed the app in Zoom, so what we keep to reach it has to go
//                             (https://developers.zoom.us/docs/integrations/oauth/, Deauthorization)
// Events older than five minutes are refused, so a captured request cannot be replayed later.
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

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

const Id = z.string().min(1).max(200);
/** What Karman reads of each event it listens for. */
const Event = z.discriminatedUnion("event", [
  z.object({
    event: z.literal("endpoint.url_validation"),
    payload: z.object({ plainToken: z.string().regex(PLAIN_TOKEN) }),
  }),
  z.object({ event: z.literal("app_deauthorized"), payload: z.object({ user_id: Id }) }),
  z.object({
    event: z.literal("recording.transcript_completed"),
    payload: z.object({ object: z.object({ host_id: Id, start_time: Id }) }),
  }),
]);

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
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { status: 400, body: { error: "Invalid JSON" } };
  }
  const read = Event.safeParse(json);
  if (!read.success)
    return (json as { event?: unknown } | null)?.event === "endpoint.url_validation"
      ? { status: 400, body: { error: "Bad plainToken" } }
      : // signed, but nothing Karman listens for
        { status: 200, body: { received: true } };
  const { event, payload } = read.data;
  if (event === "endpoint.url_validation")
    return { status: 200, body: validationAnswer(payload.plainToken, secret) };
  if (event === "app_deauthorized")
    return { status: 200, body: { received: true }, removed: payload.user_id };
  return {
    status: 200,
    body: { received: true },
    transcript: { hostId: payload.object.host_id, startTime: payload.object.start_time },
  };
}
