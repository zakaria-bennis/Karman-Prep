// The pass to one part of a recording. It is given only after the server has checked who asks (./actions.ts),
// and is good for a few minutes; the player asks again when it has run out. Server only.
import { createHmac, timingSafeEqual } from "node:crypto";

export const PASS_MINUTES = 15;

const sign = (secret: string, text: string) =>
  createHmac("sha256", secret).update(`recording:${text}`).digest("hex");

export function recordingPass(secret: string, id: string, part: number, now: number): string {
  const what = `${id}.${part}.${Math.floor(now / 1000) + PASS_MINUTES * 60}`;
  return `${what}.${sign(secret, what)}`;
}

/** What a pass opens, or null when it is made up, changed or too old. */
export function readRecordingPass(
  secret: string,
  pass: string,
  now: number
): { id: string; part: number } | null {
  const m = /^([0-9a-f-]{36})\.(\d{1,2})\.(\d{10})\.([0-9a-f]{64})$/.exec(pass);
  if (!m) return null;
  const [, id, part, until, seal] = m as unknown as string[];
  const right = Buffer.from(sign(secret, `${id}.${part}.${until}`));
  if (!timingSafeEqual(right, Buffer.from(seal)) || Number(until) * 1000 < now) return null;
  return { id, part: Number(part) };
}
