// ============================================================
// The one clock for SAT and PSAT dates, and for the days a cohort's registration closes (founder,
// 2026-12-08): "today" is the calendar day in America/Chicago, the time zone Karman runs in, and a
// test date can be listed, saved or sold only while it is after today. So the test day itself is
// none of those from midnight Central. Every list, save and sale reads this file; nothing works out
// its own "today" from UTC or from the visitor's clock.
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

const clockFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: KARMAN_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Today's calendar day in Central, as YYYY-MM-DD. */
export function centralDay(now: Date | number = Date.now()): string {
  return dayFormat.format(typeof now === "number" ? new Date(now) : now);
}

/** True while an SAT or PSAT date may be listed, saved or sold: the date is after today in Central.
 *  No date, or one that is not YYYY-MM-DD, is never open. */
export function testDateOpen(
  date: string | null | undefined,
  now: Date | number = Date.now()
): boolean {
  if (!date) return false;
  const day = date.slice(0, 10);
  return ISO_DAY.test(day) && day > centralDay(now);
}

/** How far Central is from UTC at a moment, in milliseconds (negative: behind UTC). */
function centralOffset(at: number): number {
  const p = Object.fromEntries(
    clockFormat.formatToParts(new Date(at)).map((x) => [x.type, x.value])
  ) as Record<string, string>;
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(at / 1000) * 1000;
}

/** The first moment of the Central day after `day`: a day that is open "through that day" closes
 *  here (a cohort's registration close, its countdown). Daylight saving changes at 2 am, so midnight
 *  always exists and is never doubled. */
export function endOfCentralDay(day: string): Date {
  if (!ISO_DAY.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)))
    throw new Error("The day must be YYYY-MM-DD");
  const nextMidnightUtc = Date.parse(`${day}T00:00:00Z`) + DAY_MS;
  // a first guess with the offset at UTC midnight, then once more with the offset at that guess
  const guess = nextMidnightUtc - centralOffset(nextMidnightUtc);
  return new Date(nextMidnightUtc - centralOffset(guess));
}
