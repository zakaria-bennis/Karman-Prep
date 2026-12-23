/*
 * Talking to the tutor (founder, 2026-12-22: a voice that costs little; a few seconds' wait is fine). The
 * student taps, speaks, and taps again. Their words are written out, the same tutor answers as in the ask
 * bar, and the answer is read out and shown. Never a call, and never a sound nobody asked for.
 *
 * Speech runs on Cloudflare, in the Worker the site already runs in: Whisper hears, Aura speaks. No
 * recording is kept anywhere. Off unless QUESTION_VOICE=on, and only where the ask bar is on. Pure.
 */
import type { PlanId } from "@/lib/plans/catalog";
import { hasFullTutor, questionAskOn } from "@/lib/question-ask/model";

export const voiceOn = (env: Record<string, string | undefined>): boolean =>
  env.QUESTION_VOICE === "on" && questionAskOn(env);

export const HEAR_MODEL = "@cf/openai/whisper-large-v3-turbo";
export const SAY_MODEL = "@cf/deepgram/aura-2-en";
/** Warm and even, and not the site's narrator, whose voice is made on the founder's Mac. */
export const SPEAKER = "luna";

/** The page sends 16-bit mono sound at this rate, so every browser sends the same thing. */
export const RATE = 16_000;
const WAV_HEAD = 44;
/** One turn: long enough to explain an idea, short enough to stay to the point. */
export const TURN_SECONDS = 45;
export const MOST_BYTES = WAV_HEAD + TURN_SECONDS * RATE * 2 + RATE;

/** Minutes a month, theirs and Karman's together: an hour with the full tutor, none on Free, which types. */
const FULL_MINUTES = 60;
export const monthlySeconds = (plan: PlanId): number =>
  hasFullTutor(plan) ? FULL_MINUTES * 60 : 0;

/** Everyone together in a day, so a bad day has a known top price: about $15 at Cloudflare's December 2026
 *  prices. VOICE_MOST_MINUTES changes it. */
const EVERYONE_MINUTES = 1000;
export const secondsForEveryone = (env: Record<string, string | undefined>): number => {
  const said = Number(env.VOICE_MOST_MINUTES);
  const own = env.VOICE_MOST_MINUTES?.trim() && Number.isInteger(said) && said >= 0;
  return (own ? said : EVERYONE_MINUTES) * 60;
};

/** How long a reply takes to read out, about. */
export const spokenSeconds = (text: string): number => Math.ceil(text.length / 15);

/** The seconds of sound in a WAV file of ours, or null for anything else. */
export function wavSeconds(bytes: Uint8Array): number | null {
  if (bytes.length <= WAV_HEAD || bytes.length > MOST_BYTES) return null;
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  const ours =
    tag(0) === "RIFF" &&
    tag(8) === "WAVE" &&
    tag(36) === "data" &&
    v.getUint16(20, true) === 1 &&
    v.getUint16(22, true) === 1 &&
    v.getUint32(24, true) === RATE &&
    v.getUint16(34, true) === 16;
  return ours ? (bytes.length - WAV_HEAD) / (RATE * 2) : null;
}

/** Sound as a WAV file: what the page sends. */
export function toWav(samples: Float32Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(WAV_HEAD + samples.length * 2));
  const v = new DataView(out.buffer);
  const tag = (at: number, text: string) => {
    for (let i = 0; i < text.length; i++) v.setUint8(at + i, text.charCodeAt(i));
  };
  tag(0, "RIFF");
  v.setUint32(4, out.length - 8, true);
  tag(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag(36, "data");
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => {
    const s = Math.max(-1, Math.min(1, x));
    v.setInt16(WAV_HEAD + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  });
  return out;
}

/** The reply as it should be said: a voice reads "x^2" and "3/4" badly. */
export function aloud(text: string): string {
  return text
    .replace(/sqrt\(([^()]+)\)/gi, "the square root of $1")
    .replace(/([\p{L}\d)])\^2(?!\d)/gu, "$1 squared")
    .replace(/([\p{L}\d)])\^3(?!\d)/gu, "$1 cubed")
    .replace(/([\p{L}\d)])\^\(?(-?[\p{L}\d]+)\)?/gu, "$1 to the power of $2")
    .replace(/(\d)\s*\/\s*(\d)/g, "$1 over $2")
    .replace(/\s*<=\s*|\s*≤\s*/g, " is at most ")
    .replace(/\s*>=\s*|\s*≥\s*/g, " is at least ")
    .replace(/\s*(?:!=|≠)\s*/g, " is not equal to ")
    .replace(/\s*=\s*/g, " equals ")
    .replace(/\s*<\s*/g, " is less than ")
    .replace(/\s*>\s*/g, " is greater than ")
    .replace(/(?<=[\p{L}\d)])\s*[*×·]\s*(?=[\p{L}\d(])/gu, " times ")
    .replace(/(?<=[\p{L}\d)])\s*\+\s*(?=[\p{L}\d(])/gu, " plus ")
    .replace(/(?<=[\p{L}\d)])\s+[-−–]\s+(?=[\p{L}\d(])/gu, " minus ")
    .replace(/(^|[\s(])[-−](?=\d)/g, "$1negative ")
    .replace(/π/g, "pi")
    .replace(/°/g, " degrees")
    .replace(/\s+/g, " ")
    .trim();
}
