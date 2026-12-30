// The week on a parent's Home: the minutes practiced on each day from Sunday to today, from the student's own
// log (progressData.ts). A day still to come has none. Pure.
import type { Student } from "@/app/dashboard/student/_portal/progressData";
import { dayStart } from "@/lib/dates/calendar-days";
import { daysOf } from "./studyDays";

const NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function weekOf(student: Pick<Student, "log" | "days" | "today">, now = new Date()) {
  const today = (student.today ? dayStart(student.today) : now).getDay();
  const log = daysOf(student);
  const days = NAMES.map((name, i) => ({
    name,
    minutes: i > today ? null : (log[student.days - today + i]?.minutes ?? 0),
  }));
  return { days, minutes: days.reduce((n, d) => n + (d.minutes ?? 0), 0) };
}
