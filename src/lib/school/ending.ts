/*
 * The word a student gets before their school's time ends (founder, 2026-12-30: "Students hear about it ahead
 * of time, then start Free with 50 new questions"): once from 30 days ahead, as their teachers and principal
 * do, and again in the last week. Each is put away with one press. Pure, safe on the client and the server.
 */
import { between } from "@/lib/portal/progress";
import { renewalIsSet } from "./terms";

/** Said this many days ahead, to the student and the school alike (school/_portal/SchoolTime.tsx). */
export const SOON_DAYS = 30;
const LAST_DAYS = 7;
/** Which one the student has put away, among their saved choices (student_settings.prefs). */
export const ENDING_SEEN = "schoolEndingSeen";

export interface SchoolTerm {
  free_until: string;
  billing_status: string;
}

/** The last day of a student whose schools are all ending, or null while one of them goes on. */
export function lastSchoolDay(schools: readonly SchoolTerm[]): string | null {
  if (!schools.length || schools.some((s) => renewalIsSet(s.billing_status))) return null;
  return schools
    .map((s) => s.free_until.slice(0, 10))
    .sort()
    .at(-1)!;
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
