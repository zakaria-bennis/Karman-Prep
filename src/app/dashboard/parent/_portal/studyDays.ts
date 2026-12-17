// The day sums under the parent's practice line (studyLine.ts): the log a day at a time, and minutes
// set beside the same time of day a week before. Pure and free of any screen, so the website's sample
// roster (components/site/portals/sample.ts) can use them without loading the graph.
import type { DayLog, Student } from "@/app/dashboard/student/_portal/progressData";

const empty = (day: number): DayLog => ({
  day,
  questions: 0,
  correct: 0,
  minutes: 0,
  daily10: false,
  exam: 0,
  pace: 0,
  sets: 0,
  fives: 0,
  challenge: false,
});

/** The log as one entry a day from day 0 to today, missing days empty. */
export function daysOf(student: Pick<Student, "log" | "days">): DayLog[] {
  const all = Array.from({ length: student.days + 1 }, (_, d) => empty(d));
  for (const l of student.log ?? []) if (l.day >= 0 && l.day <= student.days) all[l.day] = l;
  return all;
}

/** Minutes on days `a` to `b`, both kept; day `cut`, if inside, counts only up to this time of day. */
export function minutesOver(days: DayLog[], a: number, b: number, cut?: number): number {
  let n = 0;
  for (let d = Math.max(0, a); d <= b && d < days.length; d++)
    n += d === cut ? (days[d].byNow ?? days[d].minutes) : days[d].minutes;
  return n;
}

/** The `n` days ending today, and the `n` before them cut at this time of day: null when the student
 *  is newer than that. */
export function compare(days: DayLog[], n: number): { now: number; before: number | null } {
  const today = days.length - 1;
  const now = minutesOver(days, today - n + 1, today);
  if (today - 2 * n + 1 < 0) return { now, before: null };
  return { now, before: minutesOver(days, today - 2 * n + 1, today - n, today - n) };
}

/** One day set beside the same weekday a week before (cut at this time of day when it is today). */
export function dayChange(days: DayLog[], day: number): number | null {
  if (day - 7 < 0) return null;
  const then = days[day - 7];
  return (
    days[day].minutes - (day === days.length - 1 ? (then.byNow ?? then.minutes) : then.minutes)
  );
}

/** The seven days ending on `day`, set beside the seven before (cut at this time of day for the
 *  week that ends today). */
export function weekChange(days: DayLog[], day: number): number | null {
  if (day - 13 < 0) return null;
  const now = minutesOver(days, day - 6, day);
  return now - minutesOver(days, day - 13, day - 7, day === days.length - 1 ? day - 7 : undefined);
}

/** The seven days ending on `day`: minutes, days with practice, questions and right answers. */
export function weekOn(days: DayLog[], day: number) {
  const week = days.slice(Math.max(0, day - 6), day + 1);
  return {
    minutes: week.reduce((n, l) => n + l.minutes, 0),
    practiced: week.filter((l) => l.minutes > 0 || l.questions > 0).length,
    of: week.length,
    questions: week.reduce((n, l) => n + l.questions, 0),
    correct: week.reduce((n, l) => n + l.correct, 0),
  };
}
