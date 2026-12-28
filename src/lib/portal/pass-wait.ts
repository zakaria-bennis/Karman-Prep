// A pass bought once in its own stretch of time (founder, 2026-11-16: a Streak saver, 1 every 2 weeks, up to 3 kept).
// When it was bought is kept beside it in portal_rewards.passes, which holds only numbers. Pure, for the server that
// sells it and the card that says when the next is.
import { addDayKey, dayStart, daysBetween } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";

type Passes = Readonly<Record<string, number>>;
/** When the last one was bought (ms), written just before its coins are taken. */
export const boughtKey = (name: string) => `${name} bought`;
/** The coins spent on everything until then: still the same later, the purchase never went through. */
export const spentKey = (name: string) => `${name} spent before`;
/** A purchase still on its way after this long never arrived. */
const ON_ITS_WAY_MS = 60_000;

/** Days until the next one may be bought, by the Central calendar; 0 when it may be now. */
export function daysToNext(name: string, everyDays: number, passes: Passes, nowMs: number): number {
  const at = passes[boughtKey(name)];
  if (!at) return 0;
  const next = addDayKey(dayKey(at), everyDays);
  return Math.max(0, daysBetween(dayStart(dayKey(nowMs)), dayStart(next)));
}

/** The passes without the marks of a purchase that never went through. */
export function settledPasses(
  passes: Passes,
  spent: number,
  nowMs: number
): Record<string, number> {
  const out = { ...passes };
  for (const [key, before] of Object.entries(passes)) {
    if (!key.endsWith(spentKey(""))) continue;
    const name = key.slice(0, -spentKey("").length);
    const at = passes[boughtKey(name)] ?? 0;
    if (spent > before || nowMs - at < ON_ITS_WAY_MS) continue;
    delete out[key];
    delete out[boughtKey(name)];
  }
  return out;
}

/** "in 2 weeks", "in 3 days", "tomorrow". */
export const waitWords = (days: number) =>
  days === 14 ? "in 2 weeks" : days === 1 ? "tomorrow" : `in ${days} days`;
