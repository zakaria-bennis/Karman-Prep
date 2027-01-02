/*
 * When the student's daily email goes out: 4 pm in their own time zone (founder, 2026-12-22: "after
 * school"). The every-2-minutes cron sends a few at a time, so there is a two-hour window to get through
 * everyone; the day's log keeps it to one each. Off unless STUDENT_DAILY_EMAIL is exactly "on".
 */
import { localMinutes } from "@/lib/parent/daily-email-schedule";

export const SEND_AT = 16 * 60;
const WINDOW = 2 * 60;
/** Each one reads a whole portal, so a run takes only this many, a few at once, and starts no more after this long.
 *  Sixty runs fit in the window: 5,000 students in one time zone, when a portal takes under a second to read. */
export const BATCH = 85;
export const AT_ONCE = 5;
export const LIMIT_MS = 15_000;

export function isStudentTime(now: Date, zone: string | null): boolean {
  const local = localMinutes(now, zone ?? "");
  return local >= SEND_AT && local < SEND_AT + WINDOW;
}

export const studentEmailOn = (env: Record<string, string | undefined>) =>
  env.STUDENT_DAILY_EMAIL === "on";
