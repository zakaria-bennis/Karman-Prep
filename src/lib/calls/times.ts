/*
 * The times of the call before private tutoring (founder, 2026-12-30): every quarter hour CALL_HOURS allows,
 * every day, the first of them tomorrow. A time is always a moment (ms), never words, and is said in the
 * family's own time zone, which is never named: "Just automatically understand the time zone" (2026-12-30).
 * A zone nobody could tell is "": those times are Central, and only then say so. Pure, safe anywhere.
 */
import { centralDay, KARMAN_ZONE } from "@/lib/dates/test-day";
import { CALL_HOURS, CALL_MINUTES } from "@/lib/marketing/offer";

const DAY = 864e5;
const HOUR = 36e5;
/** How far ahead a call can be booked. */
const DAYS_AHEAD = 30;
export const CALL_MS = CALL_MINUTES * 60_000;

const formats = new Map<string, Intl.DateTimeFormat>();
function format(told: string, options: Intl.DateTimeFormatOptions) {
  const zone = told || KARMAN_ZONE;
  const key = zone + JSON.stringify(options);
  let f = formats.get(key);
  if (!f) formats.set(key, (f = new Intl.DateTimeFormat("en-US", { timeZone: zone, ...options })));
  return f;
}

/** Every time a call can start, for somebody asking on `today` (a Central day, YYYY-MM-DD). The clocks
 *  change at 2 am, so noon's distance from UTC holds for all of the day's calls. */
export function callTimes(today: string): number[] {
  const noon = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const utcNoon = noon + (i + 1) * DAY;
    const then = Number(format(KARMAN_ZONE, { hour: "numeric", hourCycle: "h23" }).format(utcNoon));
    const quarters = (CALL_HOURS.last - CALL_HOURS.from) * 4 + 1;
    return Array.from(
      { length: quarters },
      (_, q) => utcNoon + (CALL_HOURS.from + q / 4 - then) * HOUR
    );
  }).flat();
}

/** Whether a call can start then, asked now. */
export const isCallTime = (at: number, now: Date = new Date()) =>
  callTimes(centralDay(now)).includes(at);

/** Two calls that would run into each other: one person makes them all. */
export const clash = (a: number, b: number) => Math.abs(a - b) < CALL_MS;

/** The day ("2027-03-05"), hour and minute a moment is, somewhere. */
export function placeIn(at: number, zone: string) {
  const parts = format(zone, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
  };
}

export interface CallDay {
  /** YYYY-MM-DD where the family lives. */
  key: string;
  /** The times still open, earliest first. None: the day is shown and cannot be picked. */
  open: number[];
}

/** The times by the family's own days, without the ones already taken. */
export function callDays(times: readonly number[], taken: readonly number[], zone: string) {
  const days = new Map<string, number[]>();
  for (const at of times) {
    const { day } = placeIn(at, zone);
    const open = days.get(day) ?? [];
    if (!taken.some((t) => clash(t, at))) open.push(at);
    days.set(day, open);
  }
  return [...days].map(([key, open]): CallDay => ({ key, open }));
}

/** "7 pm", "7:15 pm". */
export const clockIn = (at: number, zone: string) =>
  format(zone, { hour: "numeric", minute: "2-digit" })
    .format(at)
    .replace(/\u202f/g, " ")
    .replace(":00", "")
    .toLowerCase();

/** "Thursday, March 5". */
export const dayIn = (at: number, zone: string) =>
  format(zone, { weekday: "long", month: "long", day: "numeric" }).format(at);

/** "Central Time". */
export const zoneName = (at: number, zone: string) =>
  format(zone, { timeZoneName: "longGeneric" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value ?? zone.replace(/_/g, " ");

const whole = (words: string) => words.replace(/ (?=\S+$)/, "\u00a0");
/** A line with {time} and {day} in it. "7 pm" and "March 5" never break. */
export const sayCall = (line: string, at: number, zone: string) =>
  line
    .replace("{time}", whole(clockIn(at, zone)) + (zone ? "" : ` ${zoneName(at, KARMAN_ZONE)}`))
    .replace("{day}", whole(dayIn(at, zone)));

/** This device's own zone, or "" when the browser will not say. */
export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

/** The time as the founder's own pages keep it: "2027-03-05 7:15 pm", Central (admin/portal/slot.ts). */
export function centralSlot(at: number): string {
  const p = placeIn(at, KARMAN_ZONE);
  const minute = String(p.minute).padStart(2, "0");
  return `${p.day} ${p.hour % 12 || 12}:${minute} ${p.hour < 12 ? "am" : "pm"}`;
}
