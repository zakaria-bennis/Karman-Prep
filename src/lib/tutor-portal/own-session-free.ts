// The time Add a session opens on: the first one the tutor is free at, so it never opens on its own problem. Every
// week of a weekly session is looked at, as the database will. Pure, tested.
import { addDays, dayAhead, dayStart, keyOf } from "@/lib/dates/calendar-days";
import { weekly } from "./own-session-days";

const MINUTE = 60_000;
/** Offered from 6 PM, a quarter of an hour at a time, to start by 9 PM; then the day after, for two weeks. */
const FROM = 18 * 60;
const LAST = 21 * 60;
const STEP = 15;
const DAYS = 14;

const two = (n: number) => String(n).padStart(2, "0");

/** `after`: no earlier than this day and time; tomorrow evening when it is left out. */
export function freeTime(
  sessions: readonly { start: string; end: string }[],
  {
    after,
    minutes,
    weeksFrom,
    zone,
  }: {
    after?: { day: string; time: string };
    minutes: number;
    /** How many weeks a session that starts then is set for. */
    weeksFrom: (start: string) => number;
    zone: string;
  }
): { day: string; time: string } {
  const taken = sessions.map((x) => [Date.parse(x.start), Date.parse(x.end)]);
  const free = (start: string) => {
    const at = Date.parse(start);
    return !taken.some(([from, to]) => at < to && at + minutes * MINUTE > from);
  };
  const first = after ?? { day: dayAhead(1), time: `${two(FROM / 60)}:00` };
  const [h, m] = first.time.split(":").map(Number);
  const from = h * 60 + m;
  for (let n = 0; n < DAYS; n++) {
    const day = keyOf(addDays(dayStart(first.day), n));
    for (let at = n ? FROM : from; at <= Math.max(LAST, n ? 0 : from); at += STEP) {
      const time = `${two(Math.floor(at / 60))}:${two(at % 60)}`;
      const start = new Date(`${day}T${time}:00`).toISOString();
      if (free(start) && weekly(start, weeksFrom(start), zone, time).every(free))
        return { day, time };
    }
  }
  return first;
}
