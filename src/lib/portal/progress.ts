/*
 * The record behind Progress and the Mistake Log for a real student: the days since they began,
 * their full-length exams, their test date and a log of every day. The shape is the design page's
 * own (src/app/dashboard/student/_portal/progressData.ts), so the screens draw a real student exactly as they draw
 * the made-up ones. Pure: the loader (load.ts) reads the rows and passes them in.
 *
 * Days are counted in Central time, as everywhere else in the portal (src/lib/student/streak.ts).
 */
import type { DayLog, Exam, Student } from "@/app/dashboard/student/_portal/progressData";
import { activeSeconds } from "@/lib/student/progress";
import { streaks } from "@/lib/student/streak";
import { centralDay, endOfCentralDay } from "@/lib/dates/test-day";
import { addDayKey } from "@/lib/dates/calendar-days";

export interface ProgressAnswer {
  at: string | number;
  correct: boolean;
  seconds: number;
}

export interface ProgressInput {
  nowMs: number;
  /** Every practice answer, in any order: catalog practice, Daily 10s, sets and domain quizzes. */
  answers: readonly ProgressAnswer[];
  /** Answers that count toward questions, time and pacing but never move a skill: every answered
   *  question of a full-length exam (trial items included, blanks never) and every challenge answer.
   *  Their seconds are taken as given: the caller caps any that need it. */
  counted?: readonly ProgressAnswer[];
  /** Full-length exams and diagnostics that gave a predicted score. `right` and `asked` are added to
   *  the day only for an exam whose answers are not in `counted` (an old run or a diagnostic). */
  exams: readonly {
    at: string;
    total: number;
    rw?: number;
    math?: number;
    right?: number;
    asked?: number;
    /** Its number in exam_forms, for an exam taken from the forms. */
    form?: number;
    mended?: Exam["mended"];
  }[];
  /** The days that count for the streak (src/lib/student/kept-days.ts). */
  kept: readonly string[];
  /** Days (YYYY-MM-DD) with a finished Daily 10. */
  dailyDays: readonly string[];
  /** Days with a challenge question answered. */
  challengeDays: readonly string[];
  /** One entry per finished skill set or domain quiz, at the time it finished. */
  sets: readonly string[];
  /** One entry per time-trial round, at the time it was played. */
  bursts: readonly string[];
  /** The test date the student entered (YYYY-MM-DD), if any. */
  testDate: string | null;
  /** Platinum skills (of all the skills) from the answers up to a moment; the last day uses `proficientNow`. */
  proficientAt: (answers: readonly ProgressAnswer[], atMs: number) => number;
  /** Platinum skills today, as the Library counts them. */
  proficientNow: number;
}

const MS_DAY = 86_400_000;
/** The first moment of a Central day (23 or 25 hours long when the clocks change). */
const startOfCentralDay = (day: string) => endOfCentralDay(addDayKey(day, -1)).getTime();
/** Whole days from one YYYY-MM-DD to another. */
export const between = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_DAY);
const time = (at: string | number) => (typeof at === "number" ? at : Date.parse(at));

export function buildStudent(input: ProgressInput): Student {
  const today = centralDay(input.nowMs);
  const answers = [...input.answers].sort((a, b) => time(a.at) - time(b.at));
  const exams = [...input.exams].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const starts = [
    ...answers.map((a) => centralDay(time(a.at))),
    ...(input.counted ?? []).map((a) => centralDay(time(a.at))),
    ...exams.map((e) => centralDay(time(e.at))),
    ...input.dailyDays,
  ].filter((k) => k <= today);
  const first = starts.length ? starts.reduce((a, b) => (a < b ? a : b)) : today;
  const days = Math.max(0, between(first, today));
  const indexOf = (at: string | number) => between(first, centralDay(time(at)));

  const log: DayLog[] = Array.from({ length: days + 1 }, (_, day) => ({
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
  }));
  const seconds = new Array<number>(days + 1).fill(0);
  // the same seconds, only from answers given before this time of day: a past day cut where today is
  const early = new Array<number>(days + 1).fill(0);
  const clockNow = input.nowMs - startOfCentralDay(today);
  const dayStarts = new Map<number, number>();
  const byClock = (day: number, at: string | number) => {
    if (!dayStarts.has(day)) dayStarts.set(day, startOfCentralDay(addDayKey(today, day - days)));
    return time(at) - (dayStarts.get(day) as number) <= clockNow;
  };
  const add = (a: ProgressAnswer, s: number) => {
    const l = log[indexOf(a.at)];
    if (!l) return;
    l.questions++;
    if (a.correct) l.correct++;
    seconds[l.day] += s;
    if (byClock(l.day, a.at)) early[l.day] += s;
  };
  for (const a of answers) add(a, activeSeconds(a.seconds));
  for (const a of input.counted ?? [])
    add(a, Math.max(0, Number.isFinite(a.seconds) ? a.seconds : 0));
  for (const l of log) {
    l.minutes = Math.round(seconds[l.day] / 60);
    l.byNow = Math.round(early[l.day] / 60);
    l.pace = l.questions ? Math.round(seconds[l.day] / l.questions) : 0;
    l.timed = l.questions;
  }
  for (const k of input.dailyDays)
    if (log[between(first, k)]) log[between(first, k)].daily10 = true;
  for (const k of input.challengeDays)
    if (log[between(first, k)]) log[between(first, k)].challenge = true;
  for (const at of input.sets) if (log[indexOf(at)]) log[indexOf(at)].sets++;
  for (const at of input.bursts) if (log[indexOf(at)]) log[indexOf(at)].fives++;

  const examList: Exam[] = [];
  for (const e of exams) {
    const day = indexOf(e.at);
    if (!log[day]) continue;
    const exam: Exam = { day, score: e.total };
    if (e.rw !== undefined && e.math !== undefined) Object.assign(exam, { rw: e.rw, math: e.math });
    if (e.form !== undefined) exam.form = e.form;
    if (e.mended) exam.mended = e.mended;
    // two on one day: the later one stands
    const same = examList.findIndex((x) => x.day === day);
    if (same >= 0) examList[same] = exam;
    else examList.push(exam);
    log[day].exam = examList.length;
    log[day].examForm = e.form;
    log[day].questions += e.asked ?? 0;
    log[day].correct += e.right ?? 0;
  }

  // Platinum skills at the end of each day, worked out again only on days with answers
  let upTo = 0;
  let count = 0;
  for (const l of log) {
    // the last moment of that Central day (not 23:59 UTC, which is still the afternoon in Central)
    const end = endOfCentralDay(addDayKey(today, l.day - days)).getTime() - 1;
    const before = upTo;
    while (upTo < answers.length && indexOf(answers[upTo].at) <= l.day) upTo++;
    if (upTo > before) count = input.proficientAt(answers.slice(0, upTo), end);
    l.proficient = count;
  }
  if (log.length) log[log.length - 1].proficient = input.proficientNow;

  const testIn =
    input.testDate && input.testDate >= today ? between(today, input.testDate.slice(0, 10)) : null;
  return {
    label: "You",
    days,
    // the day this record counts to, read for this request: the portal dates every day of the log
    // from it (progressData.ts todayOf), so the server's page and the browser agree
    today,
    streak: streaks(input.kept, today),
    exams: examList,
    // a prediction needs two exams (progressData.ts); until then there is none to show
    now: examList.length >= 2 ? examList[examList.length - 1].score : 0,
    testIn,
    blank:
      answers.length === 0 && !input.counted?.length && examList.length === 0 ? true : undefined,
    log,
  };
}
