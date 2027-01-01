// ============================================================
// Stepping by calendar days (review of PR 474, 2026-12-08). A day is not always 24 hours: across a
// daylight-saving change one is 23 or 25, so a date moved by `n * 86_400_000` milliseconds lands an
// hour off, at 23:00 the day before, and shows the wrong date. Every step here moves the calendar
// itself (year, month, day), so it holds in any time zone and across both changes.
//
// "Today" is the Central day (centralDay in test-day.ts), or in the student's portal their own (student/own-day.ts);
// these only count from it.
// Pure, safe on the server and in the browser.
// ============================================================

const DAY_MS = 86_400_000;

/** Midnight, on this device's clock, of a calendar day given as YYYY-MM-DD. */
export function dayStart(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** The YYYY-MM-DD of a moment on this device's calendar: the way back from dayStart. */
export const keyOf = (d: Date) =>
  new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10);

/** Midnight of the calendar day `n` days after `d`'s (before, for a negative `n`), on this device's
 *  calendar. */
export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** The YYYY-MM-DD `n` days from today on this device's calendar, as a date field has it. */
export const dayAhead = (n: number) => keyOf(addDays(new Date(), n));

/** Whole calendar days from `a`'s day to `b`'s (negative when `b` is earlier), whatever daylight
 *  saving does between them. */
export function daysBetween(a: Date, b: Date): number {
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / DAY_MS);
}

/** The YYYY-MM-DD day `n` calendar days after `key` (before, for a negative `n`). */
export function addDayKey(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
