// The minutes a student practiced in each of the last eight weeks, Sunday to Saturday: the weeks their parents' Home
// counts (app/dashboard/parent/_portal/week.ts), so one student's "This week" is one number. Pure.
import { daysOf, minutesOver } from "@/app/dashboard/parent/_portal/studyDays";
import type { Student } from "@/app/dashboard/student/_portal/progressData";
import { dayStart } from "@/lib/dates/calendar-days";

const WEEKS = 8;

/** The oldest first; the last is this week so far. */
export function weeksOf(student: Pick<Student, "log" | "days" | "today">, now: Date): number[] {
  const log = daysOf(student);
  const sunday = student.days - (student.today ? dayStart(student.today) : now).getDay();
  return Array.from({ length: WEEKS }, (_, i) => {
    const from = sunday - 7 * (WEEKS - 1 - i);
    return Math.round(minutesOver(log, from, from + 6));
  });
}
