// The days of a weekly session, by the tutor's own clock: 7:00 PM stays 7:00 PM when the clocks change.
// Pure, so it is unit-tested (own-session-days.test.ts).
const DAY = 86_400_000;

/** The most weeks one weekly session is set for at once. */
export const MOST_WEEKS = 16;

/** The clock on the wall in this zone, as minutes since a fixed point. */
function wall(ms: number, zone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    })
      .formatToParts(ms)
      .map((p) => [p.type, Number(p.value)])
  );
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) / 60_000;
}

/** `weeks` sessions a week apart from the first, at the same time on the wall. */
export function weekly(start: string, weeks: number, zone: string): string[] {
  const first = Date.parse(start);
  const at = wall(first, zone);
  return Array.from({ length: Math.max(1, Math.min(weeks, MOST_WEEKS)) }, (_, i) => {
    const plain = first + i * 7 * DAY;
    // an hour out after the clocks changed: moved back by what the wall says
    const off = wall(plain, zone) - (at + i * 7 * 24 * 60);
    return new Date(plain - off * 60_000).toISOString();
  });
}

/** How many weekly sessions fit before the SAT, itself included when it falls on the day; with no date,
 *  eight. */
export function weeksUntil(start: string, sat: string | null): number {
  if (!sat) return 8;
  const left = Math.floor((Date.parse(`${sat}T23:59:59Z`) - Date.parse(start)) / (7 * DAY)) + 1;
  return Math.max(1, Math.min(left, MOST_WEEKS));
}
