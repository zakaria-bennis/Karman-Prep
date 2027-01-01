/*
 * The word a student gets before their school's time ends (founder, 2026-12-30: "Students hear about it ahead
 * of time, then start Free with new questions"): once from 30 days ahead, as their teachers and principal
 * do, and again in the last week. Each is put away with one press. Pure, safe on the client and the server.
 */
import { centralDay } from "@/lib/dates/test-day";
import { between } from "@/lib/portal/progress";

/** Said this many days ahead, to the student and the school alike (school/_portal/SchoolTime.tsx). */
export const SOON_DAYS = 30;
const LAST_DAYS = 7;
/** Which one the student has put away, among their saved choices (student_settings.prefs). */
export const ENDING_SEEN = "schoolEndingSeen";

export interface SchoolTerm {
  free_until: string;
}

/** The last day of a student's schools: the one that goes on longest. */
export function lastSchoolDay(schools: readonly SchoolTerm[]): string | null {
  return (
    schools
      .map((s) => s.free_until.slice(0, 10))
      .sort()
      .at(-1) ?? null
  );
}

/** Whether a school's time still runs: its students' Pro ends 36 hours after its last day begins in UTC, that
 *  day's end everywhere in the country (set_school_time, 20261231230000_school_time.sql). */
export const timeRuns = (lastDay: string, now: Date): boolean =>
  now.getTime() < Date.parse(`${lastDay.slice(0, 10)}T00:00:00Z`) + 36 * 3_600_000;

/** The day to say for the moment a school's Pro ends or ended: the school's own last day, not the day after, which the
 *  36 hours reach into. A seat taken back, or a closed school, ends at its own moment, and that day is said. */
export function schoolProDay(endsAt: string): string {
  const at = new Date(endsAt);
  return at.toISOString().endsWith("T12:00:00.000Z")
    ? new Date(at.getTime() - 36 * 3_600_000).toISOString().slice(0, 10)
    : centralDay(at.getTime());
}

export interface SchoolEnding {
  /** The last day of the school's time, YYYY-MM-DD. */
  day: string;
  /** What putting it away keeps: this day's first word, or its last. */
  key: string;
}

/** What to say today, or null: too early, over, or put away. */
export function endingToSay(day: string | null, today: string, seen: unknown): SchoolEnding | null {
  if (!day) return null;
  const left = between(today, day);
  if (left < 0 || left > SOON_DAYS) return null;
  const key = `${day}:${left <= LAST_DAYS ? "week" : "month"}`;
  return seen === key ? null : { day, key };
}
