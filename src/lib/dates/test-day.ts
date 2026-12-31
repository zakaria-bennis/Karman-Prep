// ============================================================
// The one clock for SAT and PSAT dates, and for the days a cohort's registration closes (founder,
// 2026-12-08): "today" is the calendar day in America/Chicago, the time zone Karman runs in.
//   Offering a date (list it, save it, sell for it): only while it is after today, so the test day
//   itself is none of those from midnight Central (testDateOpen).
//   A date the student already saved stays theirs through the test day, and has passed only from the
//   next Central day (savedTestDatePassed): Settings shows it, Welcome does not ask again, Progress
//   says the SAT is today.
// Every list, save, sale and countdown reads this file; nothing works out its own "today" from UTC or
// from the visitor's clock.
//
// How long a purchase gives access is a different rule and stays in src/lib/plans/purchase-access.ts
// (noon UTC the day after the SAT, founder, 2026-11-08).
//
// Pure, safe on the server and in the browser.
// ============================================================

export const KARMAN_ZONE = "America/Chicago";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: KARMAN_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const clocks = new Map<string, Intl.DateTimeFormat>();
const clockIn = (timeZone: string) => {
  const known = clocks.get(timeZone);
  if (known) return known;
  const made = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  clocks.set(timeZone, made);
  return made;
};

/** Today's calendar day in Central, as YYYY-MM-DD. */
export function centralDay(now: Date | number = Date.now()): string {
  return dayFormat.format(typeof now === "number" ? new Date(now) : now);
}

/** The calendar day a stored date names, as YYYY-MM-DD: a real day of the calendar ("2027-02-30" is
 *  not), written exactly YYYY-MM-DD or as a timestamp starting with one. Null for anything else. */
export function dayOf(date: string | null | undefined): string | null {
  if (!date) return null;
  const day = date.slice(0, 10);
  const rest = date.slice(10);
  if (!ISO_DAY.test(day)) return null;
  if (rest && !(rest.startsWith("T") && !Number.isNaN(Date.parse(date)))) return null;
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? day : null;
}

/** True while an SAT or PSAT date may be listed, saved or sold: the date is after today in Central.
 *  No date, or one that is not a real YYYY-MM-DD day, is never open. */
export function testDateOpen(
  date: string | null | undefined,
  now: Date | number = Date.now()
): boolean {
  const day = dayOf(date);
  return day !== null && day > centralDay(now);
}

/** True once a date the student already saved is behind them: from the Central day after it. On the
 *  test day itself it is still their date. No date, or a malformed one, has not "passed": it is none. */
export function savedTestDatePassed(
  date: string | null | undefined,
  now: Date | number = Date.now()
): boolean {
  const day = dayOf(date);
  return day !== null && day < centralDay(now);
}

/** A saved date that is still the student's (today or ahead in Central), as YYYY-MM-DD; else null. */
export function savedTestDate(
  date: string | null | undefined,
  now: Date | number = Date.now()
): string | null {
  const day = dayOf(date);
  return day !== null && day >= centralDay(now) ? day : null;
}

/** How far a zone is from UTC at a moment, in milliseconds (negative: behind UTC). */
function offsetIn(zone: string, at: number): number {
  const p = Object.fromEntries(
    clockIn(zone)
      .formatToParts(new Date(at))
      .map((x) => [x.type, x.value])
  ) as Record<string, string>;
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(at / 1000) * 1000;
}

/** The first moment of the Central day after `day`: a day that is open "through that day" closes
 *  here (a cohort's registration close, its countdown). Daylight saving changes at 2 am, so midnight
 *  always exists and is never doubled. */
export const endOfCentralDay = (day: string): Date => endOfDayIn(day, KARMAN_ZONE);

/** The same in any time zone: a student's own day ends here (student/own-day.ts). */
export function endOfDayIn(day: string, zone: string): Date {
  if (dayOf(day) !== day) throw new Error("The day must be a real YYYY-MM-DD day");
  const nextMidnightUtc = Date.parse(`${day}T00:00:00Z`) + DAY_MS;
  // a first guess with the offset at UTC midnight, then once more with the offset at that guess
  const guess = nextMidnightUtc - offsetIn(zone, nextMidnightUtc);
  return new Date(nextMidnightUtc - offsetIn(zone, guess));
}

/** Whole Central days from today to a date: 0 on the day itself, 1 the day before, negative once it
 *  has passed. Null for no date or a malformed one. The same count on the server and in any browser. */
export function daysUntil(
  date: string | null | undefined,
  now: Date | number = Date.now()
): number | null {
  const day = dayOf(date);
  if (day === null) return null;
  const utc = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  return Math.round((utc(day) - utc(centralDay(now))) / 86_400_000);
}

/** The student's SAT among several chosen dates: the nearest that is still theirs (today or ahead in
 *  Central), so on its test day it is still the one, and from the next Central midnight the next date
 *  takes over. Null when none is ahead. Malformed dates are ignored. */
export function nearestTestDate(
  dates: readonly (string | null | undefined)[],
  now: Date | number = Date.now()
): string | null {
  const ahead = dates.map((d) => savedTestDate(d, now)).filter((d): d is string => d !== null);
  return ahead.length ? ahead.reduce((a, b) => (b < a ? b : a)) : null;
}

/** The last chosen date, passed or not: a Private purchase's access follows it. Null with none.
 *  Malformed dates are ignored. */
export function lastTestDate(dates: readonly (string | null | undefined)[]): string | null {
  const days = dates.map(dayOf).filter((d): d is string => d !== null);
  return days.length ? days.reduce((a, b) => (b > a ? b : a)) : null;
}
