/*
 * When a class on Zoom meets (meeting.ts keeps the link). On its own, without the checks and what they need,
 * because the student portal opens with it. Pure, safe on the client and the server.
 *
 *   nextMeeting   when it meets next, or that it is on now
 *   onClockOf     the days and the time it meets on another zone's clock
 *   meetingWords  "Tomorrow at 4:00 PM", on the reader's own clock
 */
/** Minutes a class may be: the choices the teacher is given. */
export const LENGTHS = [30, 45, 60, 75, 90, 120] as const;
/** A class can be joined as "on now" this long before it starts. */
export const EARLY_MINUTES = 10;

/** What a class keeps (school_classes.meeting), as meeting.ts checks it. */
export interface Meeting {
  url: string;
  /** 0 Sunday to 6 Saturday. */
  days: number[];
  /** "16:00", on the clock of `zone`. */
  at: string;
  minutes: number;
  zone: string;
}

const MINUTE = 60_000;
const DAY = 86_400_000;

/** How far a zone's clock is ahead of UTC at a moment, in ms. */
function ahead(zone: string, at: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const wall = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"));
  return wall - Math.floor(at / MINUTE) * MINUTE;
}

/** The class on now, or the next one: when it starts and ends, as moments. */
export function nextMeeting(m: Meeting, now: number): { start: number; end: number; on: boolean } {
  const [hour, minute] = m.at.split(":").map(Number);
  const today = Math.floor((now + ahead(m.zone, now)) / DAY);
  // from yesterday, for a class that runs past midnight, to the same day next week
  for (let i = -1; i <= 8; i += 1) {
    const day = (today + i) * DAY;
    if (!m.days.includes(new Date(day).getUTCDay())) continue;
    const wall = day + (hour * 60 + minute) * MINUTE;
    // twice, so an hour the clocks change is read on the right side of the change
    const guess = wall - ahead(m.zone, wall);
    const start = wall - ahead(m.zone, guess);
    const end = start + m.minutes * MINUTE;
    if (end > now) return { start, end, on: now >= start - EARLY_MINUTES * MINUTE };
  }
  throw new Error("A meeting has a day");
}

/** The days and the start time of a class as a clock in `zone` shows them, this coming week. */
export function onClockOf(m: Meeting, zone: string, now: number): Pick<Meeting, "days" | "at"> {
  const { start } = nextMeeting(m, now);
  const there = new Date(start + ahead(zone, start));
  const here = new Date(start + ahead(m.zone, start));
  const shift = there.getUTCDay() - here.getUTCDay() + 7;
  return {
    days: m.days.map((d) => (d + shift) % 7).sort(),
    at: there.toISOString().slice(11, 16),
  };
}

/** "Today at 4:00 PM", "Tomorrow at 4:00 PM", "Monday at 4:00 PM", on the reader's own clock. */
export function meetingWords(start: number, now: number, zone?: string): string {
  const day = (at: number) => Math.floor((at + ahead(zone ?? localZone(), at)) / DAY);
  const away = day(start) - day(now);
  const time = new Date(start).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: zone,
  });
  const name =
    away <= 0
      ? "Today"
      : away === 1
        ? "Tomorrow"
        : new Date(start).toLocaleDateString("en-US", {
            weekday: "long",
            timeZone: zone,
          });
  return `${away === 7 ? `Next ${name}` : name} at ${time}`;
}
const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
