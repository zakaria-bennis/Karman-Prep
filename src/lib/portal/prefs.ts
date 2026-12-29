/*
 * The student's Settings choices as they are kept with the account (student_settings.prefs), checked
 * in one place so the portal, the save action and any screen that wants them later agree. Pure, so
 * it is safe on the client and the server.
 *
 * Each choice is one key. A screen reads the keys it knows and ignores the rest, so an older shape
 * or a key another screen adds never breaks the portal. The student's own picture is kept here too
 * (`photo`), but only the picture action writes it (settings-actions.ts).
 */
import { TINT_IDS } from "./glass-tints";

type Is<T> = (value: unknown) => value is T;
const whole =
  (min: number, max: number): Is<number> =>
  (v): v is number =>
    Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const oneOf =
  <T extends string | number>(...all: readonly T[]): Is<T> =>
  (v): v is T =>
    all.includes(v as T);
const yesNo: Is<boolean> = (v) => typeof v === "boolean";

/** What each choice may be. Plain rules, not Zod: they come with the portal's first load. The save
 *  action's Zod check is made from them (prefs-patch.ts). */
export const PREF_SHAPE = {
  /** Text size as a step: 0 small, 1 standard, 2 large, 3 largest. */
  textStep: whole(0, 3),
  /** How see-through the glass is, in percent. */
  clear: whole(0, 100),
  /** Reduce motion (the site's own switch, src/lib/painting/motion.ts). */
  still: yesNo,
  angle: oneOf("rad", "deg"),
  /** Show the timer when a quiz starts. */
  showClock: yesNo,
  remindEmail: yesNo,
  notifyChat: yesNo,
  remindDaily: yesNo,
  /** The Daily 10 reminder, minutes after midnight (960 is 4:00 PM). */
  dailyAt: whole(0, 1439),
  /** Extra time on the SAT: 1 is standard time. */
  extraTime: oneOf(1, 1.5, 2),
  theme: oneOf("light", "dark"),
  /** The glass tint picked in Rewards (glass-tints.ts). One the student does not own reads as the
   *  free one wherever it is used. */
  glass: oneOf(...TINT_IDS),
} as const;

export type Prefs = {
  [K in keyof typeof PREF_SHAPE]: (typeof PREF_SHAPE)[K] extends Is<infer T> ? T : never;
};
export type PrefKey = keyof Prefs;
export const PREF_KEYS = Object.keys(PREF_SHAPE) as PrefKey[];

export const isPrefKey = (key: string): key is PrefKey => key in PREF_SHAPE;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The choices an account holds, leaving out anything unknown or out of range. */
export function readPrefs(raw: unknown): Partial<Prefs> {
  if (!isRecord(raw)) return {};
  const out: Partial<Record<PrefKey, unknown>> = {};
  for (const key of PREF_KEYS) if (PREF_SHAPE[key](raw[key])) out[key] = raw[key];
  return out as Partial<Prefs>;
}

/** A picture Clerk serves (img.clerk.com, images.clerk.dev). A picture is copied from Clerk by the
 *  server, never typed in, so this is a second check on what is kept and drawn. */
export function isPhotoUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /\.clerk\.(com|dev)$/.test(url.hostname);
  } catch {
    return false;
  }
}

/** The student's own picture, if they set one. */
export const readPhoto = (raw: unknown): string | null =>
  isRecord(raw) && isPhotoUrl(raw.photo) ? raw.photo : null;

/** Light or dark when the portal opens: ?night=0 asks for light (the design page's pictures), then
 *  the student's saved choice, then dark (founder, 2026-11-18: dark by default). */
export function startsDark(night: string | null, raw: unknown): boolean {
  if (night === "0") return false;
  return readPrefs(raw).theme !== "light";
}
