/*
 * The days a Cohort class meets, worked out from its first day, its weekdays and its hour. Pure, so the form can
 * show the last day while it is filled in and the server writes the same ones. Every time is Central.
 */
import { addDayKey } from "@/lib/dates/calendar-days";
import { centralMoment } from "./workshop-rules";

export interface ClassDay {
  start: string;
  end: string;
}
const MINUTE = 60_000;

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const weekdayOf = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

/** One class day; null when the day or the hour is not a real one. */
export function oneDay(day: string, time: string, minutes: number): ClassDay | null {
  const at = centralMoment(day, time);
  return at === null
    ? null
    : { start: new Date(at).toISOString(), end: new Date(at + minutes * MINUTE).toISOString() };
}

/** `count` class days from `first` on, on these weekdays (0 is Sunday), at the same hour all through, over a
 *  clock change too. Null when something is missing or not real. */
export function planDays(p: {
  first: string;
  weekdays: readonly number[];
  time: string;
  count: number;
  minutes: number;
}): ClassDay[] | null {
  if (!p.weekdays.some((d) => d >= 0 && d <= 6) || !(p.count >= 1 && p.count <= 60)) return null;
  const out: ClassDay[] = [];
  for (let day = p.first; out.length < p.count; day = addDayKey(day, 1)) {
    const made = oneDay(day, p.time, p.minutes);
    if (!made) return null;
    if (p.weekdays.includes(weekdayOf(day))) out.push(made);
  }
  return out;
}

/** The first of `days` that falls on top of one in `taken`. */
export function clash(days: readonly ClassDay[], taken: readonly ClassDay[]): ClassDay | null {
  return (
    days.find((d) =>
      taken.some(
        (t) => Date.parse(d.start) < Date.parse(t.end) && Date.parse(t.start) < Date.parse(d.end)
      )
    ) ?? null
  );
}
