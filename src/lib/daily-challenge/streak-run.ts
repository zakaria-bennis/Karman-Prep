/*
 * The challenge streak. A challenge answer is filed under the challenge's own day, which turns over
 * at midnight UTC (utcDayKey: the same two questions for every student), so the streak has to be read
 * on that same day. Read on the student's local day it was wrong every evening: at 6:18 pm Central
 * the day's answers sat under "tomorrow", and the portal said "0 day streak, start a streak today"
 * beside an end screen that said "1 day in a row" (walk, 2026-12-01).
 */
import { streaks } from "@/lib/student/streak";
import { utcDayKey } from "./selection";

export function challengeRun(
  /** Days (the challenge's own keys) with an answer. */
  days: readonly string[],
  /** Days kept with a Streak saver. */
  saved: readonly string[],
  now: Date
): { current: number; longest: number } {
  return streaks([...new Set([...days, ...saved])].sort(), utcDayKey(now));
}
