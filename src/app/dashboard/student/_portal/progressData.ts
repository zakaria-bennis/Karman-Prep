// The students behind the Progress page, and what is worked out from them: the line of the predicted
// score, a log of every day, and the dates. A signed-in student's record is built on the server
// (src/lib/portal/progress.ts) and carries its own day log (`log`); the made-up students below are
// for the design page and work theirs out here.
import { centralDay } from "@/lib/dates/test-day";
import { addDayKey, addDays, dayStart } from "@/lib/dates/calendar-days";
import type { Mended } from "@/lib/exams/held";
import { streaks } from "@/lib/student/streak";
import type { Ledger } from "@/lib/portal/still-missed";
import type { RealSitting } from "./mistakeLogData";
import { SKILLS72 } from "@/lib/skills/ids72";

export const DAY = 86_400_000;

/** The day a student's log ends on, from midnight: a real student's own (read by the server for this
 *  request, Student.today), else today in Central (the design page's made-up students). Never a constant fixed when the module loaded: that
 *  went stale on a long-running server and differed between the server and the browser. */
export const todayOf = (student: Student) => dayStart(student.today ?? centralDay());
export const round10 = (n: number) => Math.round(n / 10) * 10;

/** A full-length exam: its day and total, and its two sections when they were stored. */
export type Exam = {
  day: number;
  score: number;
  rw?: number;
  math?: number;
  /** Its number in exam_forms (99 is the placement exam), when the exam was one of the forms. */
  form?: number;
  /** A skill with an old mistake, every question on it right in this exam (lib/exams/held.ts). */
  mended?: Mended;
};
export type Student = {
  label: string;
  /** Days since they began. */
  days: number;
  /** A real student's own today, YYYY-MM-DD, read by the server for this request: the day
   *  `days`, `testIn` and the log count to. The made-up students have none (todayOf). */
  today?: string;
  exams: readonly Exam[];
  /** Turns in the prediction between exams (stand-in data only). */
  turns?: readonly Exam[];
  /** Today's prediction. */
  now: number;
  /** Days until the test date they entered, if they entered one. */
  testIn: number | null;
  /** A student who has answered nothing yet. */
  blank?: boolean;
  /** A real student's streak and their longest (src/lib/student/streak.ts), worked out on the server. */
  streak?: { current: number; longest: number };
  /** A real student's own log of every day, from day 0 to today. */
  log?: readonly DayLog[];
  /** A real student's sittings for the Mistake Log, newest first. */
  sittings?: readonly RealSitting[];
  /** Every mistake there is, whichever sittings are here: only on the student's own pages. */
  mistakes?: Ledger;
};

/** Questions to answer before a full-length exam is suggested. It is a suggestion, not a gate
 *  (founder, 2026-11-15). */
export const BEFORE_EXAM = 100;

export const STUDENTS = {
  // brand new: nothing answered, so Progress is the page that says where to start
  day1: { label: "Day 1", days: 0, exams: [], now: 0, testIn: null, blank: true },
  // a little practice, under 100 questions, no exam yet
  days2: { label: "2 days", days: 2, exams: [], now: 0, testIn: null },
  new: { label: "6 days", days: 6, exams: [{ day: 4, score: 1180 }], now: 0, testIn: null },
  weeks3: {
    label: "3 weeks",
    days: 21,
    exams: [
      { day: 2, score: 1200 },
      { day: 12, score: 1230 },
      { day: 20, score: 1270 },
    ],
    now: 1270,
    // their test is months off, the other two are near: the badge's three colors can all be seen
    testIn: 118,
  },
  // this one slipped in the last week, so the 7-day span shows red
  weeks9: {
    label: "9 weeks",
    days: 63,
    exams: [
      { day: 3, score: 1200 },
      { day: 14, score: 1230 },
      { day: 28, score: 1290 },
      { day: 42, score: 1320 },
      { day: 52, score: 1370 },
    ],
    turns: [{ day: 56, score: 1410 }],
    now: 1380,
    testIn: 20,
  },
  // on the way up: Maya of the sample tutor portal (src/app/dev/tutor-tour/sample.ts), and the For
  // tutors page's picture of a student's Progress
  rising: {
    label: "2 months",
    days: 60,
    exams: [
      { day: 3, score: 1290, rw: 650, math: 640 },
      { day: 22, score: 1340, rw: 670, math: 670 },
      { day: 40, score: 1380, rw: 680, math: 700 },
      { day: 57, score: 1430, rw: 690, math: 740 },
    ],
    now: 1430,
    testIn: 81,
  },
  months7: {
    label: "7 months",
    days: 212,
    exams: [
      { day: 6, score: 1090 },
      { day: 24, score: 1120 },
      { day: 45, score: 1190 },
      { day: 70, score: 1240 },
      { day: 96, score: 1310 },
      { day: 121, score: 1350 },
      { day: 148, score: 1420 },
      { day: 170, score: 1460 },
      { day: 196, score: 1530 },
    ],
    now: 1550,
    testIn: 6,
  },
} as const satisfies Record<string, Student>;
export type StudentKey = keyof typeof STUDENTS;

export type Series = "total" | "rw" | "math";
export const NAMES: Record<Series, string> = {
  total: "Predicted score",
  rw: "Predicted Reading and Writing score",
  math: "Predicted Math score",
};
export const CHIPS: Record<Series, string> = {
  total: "Total",
  rw: "Reading and Writing",
  math: "Math",
};

export type Point = { day: number } & Record<Series, number>;

/** An exam's point on the graph: its own two sections, or, for a stand-in, the total split. */
export const pointOf = (exam: Exam): Point =>
  exam.rw !== undefined && exam.math !== undefined
    ? { day: exam.day, total: exam.score, rw: exam.rw, math: exam.math }
    : split(exam.day, exam.score);

/** Whether every exam on the graph has its own two section scores. A real student's exam with only
 *  a total (an older diagnostic, kept as a score range) has none: their section lines would be the
 *  stand-in split below, so the graph shows the total alone (data audit, 2026-12-04). The made-up
 *  students on the design pages keep their split. */
export const sectionsKnown = (student: Student): boolean =>
  !student.log || student.exams.every((e) => e.rw !== undefined && e.math !== undefined);

/** A total split into its two sections (stand-in arithmetic). */
export const split = (day: number, total: number): Point => {
  const math = round10(total * (0.51 + 0.015 * Math.sin(day / 9)));
  return { day, total, math, rw: total - math };
};

/** The line for every day from the first exam to today. A prediction needs two exams, but once the
 *  second is taken the line is drawn back to the first, the student's starting point, so no part of
 *  the graph is empty. Between exams it rises and dips with practice (stand-in texture), in tens. */
export function predict(student: Student): Point[] {
  const { exams, days, now } = student;
  if (exams.length < 2) return [];
  if (student.log) return predictReal(exams, days);
  const marks = [...exams, ...(student.turns ?? []), { day: days, score: now }].sort(
    (a, b) => a.day - b.day
  );
  const points: Point[] = [];
  for (let day = exams[0].day; day <= days; day++) {
    const next = marks.findIndex((m) => m.day >= day);
    const a = marks[Math.max(0, next - 1)];
    const b = marks[next];
    const t = b.day === a.day ? 1 : (day - a.day) / (b.day - a.day);
    const wobble = day === days ? 0 : Math.sin(day * 0.9) * 4 + Math.sin(day * 0.31) * 5;
    points.push(split(day, round10(a.score + (b.score - a.score) * t + wobble)));
  }
  return points;
}

/** A real student's line: straight from exam to exam, held level from the last exam to today. No
 *  texture is added; nothing between two exams is known. */
function predictReal(exams: readonly Exam[], days: number): Point[] {
  const sorted = [...exams].sort((a, b) => a.day - b.day);
  const marks = sorted.map(pointOf);
  // the total from the exams' own totals, never from a split of one: an exam with only a total keeps it
  const whole = sorted.every((e) => e.rw !== undefined && e.math !== undefined);
  const points: Point[] = [];
  for (let day = marks[0].day; day <= days; day++) {
    const next = marks.findIndex((m) => m.day >= day);
    if (next === -1) {
      points.push({ ...marks[marks.length - 1], day });
      continue;
    }
    const a = marks[Math.max(0, next - 1)];
    const b = marks[next];
    const t = b.day === a.day ? 1 : (day - a.day) / (b.day - a.day);
    // never rounded: two sections rounded apart made the total a saw's teeth, 10 up and 10 down a day
    const at = (k: Series) => a[k] + (b[k] - a[k]) * t;
    points.push({
      day,
      total: whole ? at("rw") + at("math") : at("total"),
      rw: at("rw"),
      math: at("math"),
    });
  }
  return points;
}

/** The score that is said for each of these days of the line. A real student's is the last exam's on or
 *  before the day: the line between two exams is only drawn from one to the other, and nothing on it was
 *  ever scored. A stand-in's is the line's own. */
export const saidOn = (student: Student, points: readonly Point[]): readonly Point[] => {
  if (!student.log) return points;
  const marks = [...student.exams].sort((a, b) => a.day - b.day).map(pointOf);
  return points.map((p) => ({ ...(marks.findLast((m) => m.day <= p.day) ?? p), day: p.day }));
};

/** The calendar date of a day of the student's log, stepped by calendar days (never by 24 hours,
 *  which names the day before across a daylight-saving change). */
export const dateOf = (student: Student, day: number) =>
  addDays(todayOf(student), day - student.days);
/** The one that takes the most room, of what a number will say. */
export const longest = (words: string[]) =>
  words.reduce((a, b) => (b.length > a.length ? b : a), "");

export const short = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const long = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric" });

/** One day of a student's log. */
export type DayLog = {
  day: number;
  questions: number;
  correct: number;
  /** Minutes spent answering questions: each answer's own time, at most two minutes of it
   *  (src/lib/student/progress.ts). Lessons read or watched leave no record yet, so they are not in
   *  it, and idle time is never counted. */
  minutes: number;
  /** The same minutes, counting only answers given before this time of day: a finished
   *  day measured the way today so far is, so today can be set beside "this time last week". A real
   *  student's log only. */
  byNow?: number;
  /** The Daily 10 was finished that day. */
  daily10: boolean;
  /** Which full-length exam was taken that day, counted from 1; 0 for none. */
  exam: number;
  /** That exam's number in exam_forms (99 is the placement exam), when known: the name it is shown
   *  by. `exam` only counts the exams taken, so it must never be shown as the exam's number. */
  examForm?: number;
  /** Seconds a question took on timed work that day, on average; 0 if nothing was done. */
  pace: number;
  /** How many answers the pace was taken from (a real student's log): exam questions count toward
   *  questions but carry no time, so pace is weighted by this instead. */
  timed?: number;
  /** What the day's practice was made of, for the Mistake Log: skill sets of 8 questions, bursts of
   *  5 (a time trial or endless mode), and whether the challenge question was answered. */
  sets: number;
  fives: number;
  challenge: boolean;
  /** How many skills were Platinum at the end of the day (a real student's log). */
  proficient?: number;
};

/** Seconds a question the real SAT allows, on average: 134 minutes for 98 questions. Standard time;
 *  a student's accommodations will change this once Settings holds them. */
export const SAT_PACE = Math.round((134 * 60) / 98);

/** The same "random" number every time for the same day and purpose, so the page never flickers. */
const noise = (day: number, k: number) => {
  const v = Math.sin(day * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Every day from the first to today (stand-in): most days have practice, some are rest days, exam days
 *  are long, and the last stretch is an unbroken run of Daily 10s. */
export function activity(student: Student): DayLog[] {
  if (student.log) return [...student.log];
  const run = Math.min(12, Math.ceil(student.days / 2));
  const logs: DayLog[] = [];
  for (let day = 0; day <= student.days; day++) {
    const exam = student.exams.findIndex((e) => e.day === day) + 1;
    const recent = day > student.days - run;
    const rest = student.blank || (!exam && !recent && noise(day, 1) < 0.2);
    const daily10 = !rest && (recent || noise(day, 2) < 0.8);
    const sets = rest ? 0 : Math.floor(noise(day, 3) * 4);
    const fives = rest ? 0 : Math.floor(noise(day, 4) * 3);
    const challenge = !rest && noise(day, 8) < 0.7;
    const practice = (daily10 ? 10 : 0) + sets * 8 + fives * 5 + (challenge ? 1 : 0);
    const questions = practice + (exam ? 98 : 0);
    const rate = 0.6 + 0.24 * (day / Math.max(1, student.days)) + (noise(day, 5) - 0.5) * 0.16;
    logs.push({
      day,
      questions,
      correct: Math.round(questions * Math.min(0.98, rate)),
      minutes: Math.round(practice * (1 + noise(day, 6) * 0.5)) + (exam ? 134 : 0),
      daily10,
      exam,
      pace: questions
        ? Math.round(98 - 18 * (day / Math.max(1, student.days)) + (noise(day, 7) - 0.5) * 14)
        : 0,
      sets,
      fives,
      challenge,
    });
  }
  return logs;
}

/** How many skills there are, for a count of the Platinum ones. */
export const SKILLS = SKILLS72.length;
/** How many were Platinum by a given day (stand-in). */
const proficientBy = (day: number) => Math.min(SKILLS, Math.floor(Math.max(0, day) * 0.4));

/** How many skills were Platinum at the end of a day: from the log when it says, else stand-in. */
export const proficientOn = (logs: readonly DayLog[], day: number) =>
  day < 0
    ? logs[0]?.proficient !== undefined
      ? 0
      : proficientBy(day)
    : (logs[day]?.proficient ?? proficientBy(day));

/** The sums over a run of days, both ends included. */
export function sumOver(logs: DayLog[], from: number, to: number) {
  const days = logs.filter((l) => l.day >= from && l.day <= to);
  const questions = days.reduce((n, l) => n + l.questions, 0);
  const correct = days.reduce((n, l) => n + l.correct, 0);
  return {
    questions,
    minutes: days.reduce((n, l) => n + l.minutes, 0),
    practiced: days.filter((l) => l.questions > 0).length,
    accuracy: questions ? Math.round((correct / questions) * 100) : 0,
    exams: days.filter((l) => l.exam > 0).length,
    proficient: proficientOn(logs, to) - proficientOn(logs, from - 1),
  };
}

/** The streak now and the longest: a real student's as the server counted it; a made-up one's from the
 *  days of their log with a finished task, by the same rule. */
export function streakOf(student: Student, logs: readonly DayLog[]) {
  if (student.streak) return student.streak;
  const key = (day: number) => addDayKey(student.today ?? centralDay(), day - student.days);
  const done = logs.filter((l) => l.daily10 || l.challenge || l.sets > 0 || l.exam > 0);
  return streaks(
    done.map((l) => key(l.day)),
    key(student.days)
  );
}
