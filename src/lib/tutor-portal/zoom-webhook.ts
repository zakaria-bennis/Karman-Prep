// Zoom's webhook checks, from Zoom's webhook docs (https://developers.zoom.us/docs/api/webhooks/):
//   endpoint.url_validation   answer { plainToken, encryptedToken }, where encryptedToken is the hex
//                             HMAC SHA-256 of plainToken keyed with the app's secret token
//   every event               header x-zm-signature = "v0=" + hex HMAC SHA-256 of
//                             "v0:{x-zm-request-timestamp}:{raw body}", keyed with the secret token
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
