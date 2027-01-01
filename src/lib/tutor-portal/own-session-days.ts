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

const WEEK_MIN = 7 * 24 * 60;

/** The time on the wall the weeks after this one keep: its own. Set for an hour the clocks skip that night, it
 *  stands an hour on, and the weeks after it keep the hour that was picked ("02:30"). */
function kept(first: number, zone: string, picked?: string): number {
  const own = wall(first, zone);
  if (!picked) return own;
  const [h, m] = picked.split(":").map(Number);
  const asked = own - (own % (24 * 60)) + h * 60 + m;
  const on = own - asked;
  return on > 0 && on <= 60 && wall(first - on * 60_000, zone) !== asked ? asked : own;
}

/** This time `weeks` weeks on, at the same time on the wall. */
function weeksOn(start: string, weeks: number, zone: string, picked?: string): string {
  const first = Date.parse(start);
  const plain = first + weeks * 7 * DAY;
  // an hour out after the clocks changed: moved back by what the wall says
  const wanted = kept(first, zone, picked) + weeks * WEEK_MIN;
  const same = plain - (wall(plain, zone) - wanted) * 60_000;
  // an hour the clocks skip that night: the one after it, as a phone's calendar has it
  return new Date(wall(same, zone) === wanted ? same : Math.max(plain, same)).toISOString();
}

/** `weeks` sessions a week apart from the first, at the same time on the wall. `picked`: the time as it was picked. */
export const weekly = (start: string, weeks: number, zone: string, picked?: string): string[] =>
  Array.from({ length: Math.max(1, Math.min(weeks, MOST_WEEKS)) }, (_, i) =>
    weeksOn(start, i, zone, picked)
  );

/** How many weeks after `first` this is, when both are on the same day of the week at the same time on the
 *  wall; null when they are not. */
export function weeksBetween(first: string, other: string, zone: string): number | null {
  const apart = wall(Date.parse(other), zone) - wall(Date.parse(first), zone);
  const weeks = Math.round(apart / WEEK_MIN);
  const on = (a: string, n: number, b: string) => Date.parse(weeksOn(a, n, zone)) === Date.parse(b);
  // the night the clocks skip its hour, either of them is an hour on
  return apart === weeks * WEEK_MIN || on(first, weeks, other) || on(other, -weeks, first)
    ? weeks
    : null;
}

/** Where each session of a weekly row goes when the first of them moves to `to`: as many weeks after it as
 *  before. One that isn't on the row (another day, or moved alone earlier) is left out. */
export const movedRow = <T extends { start: string }>(
  row: readonly T[],
  first: string,
  to: string,
  zone: string,
  picked?: string
): { of: T; to: string }[] =>
  row.flatMap((of) => {
    const weeks = weeksBetween(first, of.start, zone);
    return weeks === null || weeks < 0 ? [] : [{ of, to: weeksOn(to, weeks, zone, picked) }];
  });

/** How many weekly sessions fit before the SAT, itself included when it falls on the day; with no date, or begun
 *  after it, eight. */
export function weeksUntil(start: string, sat: string | null): number {
  if (!sat) return 8;
  const left = Math.floor((Date.parse(`${sat}T23:59:59Z`) - Date.parse(start)) / (7 * DAY)) + 1;
  return left < 1 ? 8 : Math.min(left, MOST_WEEKS);
}
