/*
 * The challenge streak. A challenge answer is filed under the challenge's own day, which turns over
 * at midnight Central (challengeDayKey: the same two questions for every student), so the streak has
 * to be read on that same day, never on the student's local day: the two disagree for part of every
 * day outside Central time, and the portal would say "0 day streak" beside an end screen that says
 * "1 day in a row" (seen 2026-12-01, when the challenge's day was still the UTC day).
 */
import { streaks } from "@/lib/student/streak";
import { challengeDayKey } from "./selection";

export function challengeRun(
  /** Days (the challenge's own keys) with an answer. */
  days: readonly string[],
  /** Days kept with a Streak saver. */
  saved: readonly string[],
  now: Date
): { current: number; longest: number } {
  return streaks([...new Set([...days, ...saved])].sort(), challengeDayKey(now));
}
