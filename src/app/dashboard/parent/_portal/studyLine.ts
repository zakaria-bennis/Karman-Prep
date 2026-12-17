// What the parent's practice line is drawn from: the student's own day log (progressData.ts),
// minutes a day. Pure, so the sums and the comparisons can be tested without a screen.
//   - The foot of the graph is 0: a day with no practice touches it.
//   - The big figure is the total over the span; the change sets it beside the span before, green if
//     more and red if less. Today is not over, so the span before is cut at the same time of day
//     (DayLog.byNow): today so far is set beside "this time last week", never beside a whole day.
//   - Up to a month, one point a day. From three months, one point a week (the seven days ending on
//     it): a point a day over months is a thicket of spikes to the ground.
import { spanFor, type Span, type SpanKey } from "@/app/dashboard/student/_portal/ProgressGraph";
import {
  dateOf,
  long,
  short,
  type DayLog,
  type Student,
} from "@/app/dashboard/student/_portal/progressData";
import { clock } from "@/app/dashboard/student/_portal/progressStats";

export type StudyPoint = { day: number; value: number };

export interface StudyModel {
  span: Span;
  /** The first point's day. */
  from: number;
  /** A point a day, or a point a week (`weekly`), the last one today's. */
  points: StudyPoint[];
  weekly: boolean;
  /** Minutes over the span, today so far included. */
  total: number;
  /** Minutes more (or less) than the span before, measured to the same time of day; null when there
   *  is no whole span before to set it beside (all time, or a student newer than two spans). */
  change: number | null;
  /** Every day from the first to today. */
  days: DayLog[];
}

/** The span shown first: the last seven days, once there are seven. */
export const FIRST_SPAN: SpanKey = "7d";
/** No one-day span: a day is a single point, and the day's own page says more. */
export const NO_SPANS: readonly SpanKey[] = ["1d"];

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
function minutesOver(days: DayLog[], a: number, b: number, cut?: number): number {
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

export function studyModel(
  student: Pick<Student, "log" | "days">,
  wanted: SpanKey | null
): StudyModel {
  const days = daysOf(student);
  const today = student.days;
  const span = spanFor(wanted ?? FIRST_SPAN, today + 1, true, NO_SPANS);
  const n = span.days === Infinity ? today + 1 : span.days;
  const weekly = n > 31 && today >= 45;
  const from = Math.max(0, today - n + 1);
  let points: StudyPoint[];
  if (weekly) {
    // a point every seven days back from today, each the week ending on it, while a whole week fits
    points = [];
    for (let d = today; d - 6 >= from; d -= 7)
      points.unshift({ day: d, value: weekOn(days, d).minutes });
  } else {
    points = days.slice(from).map((l) => ({ day: l.day, value: l.minutes }));
  }
  const c = span.days === Infinity ? null : compare(days, n);
  return {
    span,
    from: points[0].day,
    points,
    weekly,
    total: minutesOver(days, from, today),
    change: c && c.before !== null ? c.now - c.before : null,
    days,
  };
}

/** Round minutes up the side, in steps a clock reads easily (15m, 30m, 1h, 2h ...), the ground first
 *  and never fewer than two marks. */
export function minuteMarks(values: number[]): number[] {
  const high = Math.max(0, ...values);
  const STEPS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720, 900, 1200];
  const step = STEPS.find((s) => s * 4 >= high) ?? Math.ceil(high / 4 / 60) * 60;
  const top = Math.max(step, Math.ceil(high / step) * step);
  const marks: number[] = [];
  for (let m = 0; m <= top; m += step) marks.push(m);
  return marks;
}

/** A length of practice on the side of the graph: "45m", "2h", "1h 30m". */
export const minuteMark = (m: number) =>
  m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`;

/** What a day was made of, from the log alone: "Daily 10, 2 skill sets". Never a question. */
export function madeOf(l: DayLog): string {
  const parts: string[] = [];
  if (l.exam) parts.push("Full-length exam");
  if (l.daily10) parts.push("Daily 10");
  if (l.sets) parts.push(l.sets === 1 ? "1 skill set" : `${l.sets} skill sets`);
  if (l.fives) parts.push(l.fives === 1 ? "1 time trial" : `${l.fives} time trials`);
  if (l.challenge) parts.push("Challenge question");
  return parts.join(", ");
}

/** What the change is set beside, after the signed minutes. */
const BESIDE: Record<SpanKey, string> = {
  "1d": "vs this time yesterday",
  "7d": "vs this time last week",
  "2w": "vs the 2 weeks before",
  "1m": "vs the month before",
  "3m": "vs the 3 months before",
  "6m": "vs the 6 months before",
  "1y": "vs the year before",
  all: "",
};

/** "+1h 2m", "−25m", with the true minus sign. */
export const signedTime = (m: number) => `${m > 0 ? "+" : m < 0 ? "−" : ""}${clock(Math.abs(m))}`;
export const way = (m: number | null) => (m === null || m === 0 ? "flat" : m > 0 ? "up" : "down");

/** Questions and right answers in one line: "34 questions, 27 right, 7 wrong". */
function answered(questions: number, correct: number): string {
  if (!questions) return "No questions";
  const n = (x: number) => x.toLocaleString("en-US");
  return `${n(questions)} ${questions === 1 ? "question" : "questions"}, ${n(correct)} right, ${n(questions - correct)} wrong`;
}

/** What the line says above the graph, for the span or for the day (week) pointed at: the name, the
 *  minutes, the change with what it is set beside, and two lines on what was answered and what it was
 *  made of. The parent portal (StudyTime.tsx) and the website's sample (site/portals/ParentLine.tsx)
 *  both read it, so the two never say it differently. */
export function studyRead(student: Student, m: StudyModel, at: number | null) {
  const today = student.days;
  const point = at === null ? null : (m.points[at] ?? null);
  const dayLog: DayLog | null = point && !m.weekly ? m.days[point.day] : null;
  const week = point && m.weekly ? weekOn(m.days, point.day) : null;

  // the name: the span's total, or the day (week) pointed at
  const when = (day: number) => (day === today ? "Today" : long(dateOf(student, day)));
  const title = !point
    ? "Practice time"
    : m.weekly
      ? point.day === today
        ? "This week so far"
        : `Week of ${short(dateOf(student, point.day - 6))}`
      : when(point.day);
  const minutes = point ? point.value : m.total;
  const change = point
    ? m.weekly
      ? weekChange(m.days, point.day)
      : dayChange(m.days, point.day)
    : m.change;
  const beside = point
    ? m.weekly
      ? point.day === today
        ? "vs this time last week"
        : "vs the week before"
      : point.day === today
        ? // the same moment seven days back: "this time last week" says it, and a weekday's name
          // made the line too long for a 360-wide phone
          "vs this time last week"
        : "vs a week earlier"
    : BESIDE[m.span.key];
  // with nothing whole to set it beside, the line says what the number covers, in the ink's color
  const ticker =
    change !== null && beside
      ? change === 0
        ? `Same as ${beside.slice(3)}`
        : `${signedTime(change)} ${beside}`
      : point
        ? "Nothing to set it beside yet"
        : m.span.key === "all" || m.span.days > today + 1
          ? `Since ${short(dateOf(student, 0))}`
          : `${m.span.said[0].toUpperCase()}${m.span.said.slice(1)}`;

  // the two lines under the change: what was answered, and what it was made of
  const span = !point
    ? m.days.slice(Math.max(0, today - (m.span.days === Infinity ? today : m.span.days - 1)))
    : null;
  const first = dayLog
    ? answered(dayLog.questions, dayLog.correct)
    : week
      ? answered(week.questions, week.correct)
      : answered(
          span!.reduce((n, l) => n + l.questions, 0),
          span!.reduce((n, l) => n + l.correct, 0)
        );
  const practiced = (n: number, of: number) =>
    of === 1 ? (n ? "Practiced" : "No practice") : `Practiced ${n} of ${of} days`;
  const second = dayLog
    ? madeOf(dayLog) || (dayLog.minutes ? "Practice questions" : "No practice")
    : week
      ? practiced(week.practiced, week.of)
      : practiced(span!.filter((l) => l.minutes > 0 || l.questions > 0).length, span!.length);

  return { point, title, minutes, change, way: way(change), ticker, first, second };
}
