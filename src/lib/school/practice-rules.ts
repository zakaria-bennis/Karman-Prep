/*
 * A practice a class does together, while its teacher watches: how long, how many questions, who is where,
 * and which question the class got wrong most. Pure, and safe in the browser.
 */

/** What a teacher can start: the minutes, and the questions that fit in them. */
export const PRACTICE_LENGTHS = [
  { minutes: 10, questions: 7 },
  { minutes: 15, questions: 10 },
  { minutes: 20, questions: 13 },
] as const;
export type PracticeMinutes = (typeof PRACTICE_LENGTHS)[number]["minutes"];
export const USUAL_MINUTES: PracticeMinutes = 15;

export interface PracticeTimes {
  practice_started_at?: string | null;
  practice_minutes?: number | null;
  practice_ended_at?: string | null;
}

/** When its time is up, in ms; null for homework. */
export const practiceEnds = (p: PracticeTimes): number | null =>
  p.practice_started_at && p.practice_minutes
    ? Date.parse(p.practice_started_at) + p.practice_minutes * 60_000
    : null;

/** Whether a class is in it now: started, not ended, and time left. */
export const isLive = (p: PracticeTimes, now: number): boolean =>
  !p.practice_ended_at && (practiceEnds(p) ?? 0) > now;

/** When it was over: ended by the teacher, or out of time, whichever came first; null for homework. */
export const overAt = (p: PracticeTimes): number | null => {
  const ends = practiceEnds(p);
  if (ends === null) return null;
  return p.practice_ended_at ? Math.min(ends, Date.parse(p.practice_ended_at)) : ends;
};

/** The question on a student's screen as it ends is still taken for this long. */
const GRACE_MS = 2 * 60_000;
/** A student's own page hears of the end a little late, and an answer given meanwhile is not that last one. */
const HEARD_MS = 15_000;

/** How long the last answers may still come in, in ms; 0 once they are all in, or for homework. */
export const settlesIn = (p: PracticeTimes, now: number): number => {
  const over = overAt(p);
  return over === null || now < over ? 0 : Math.max(0, over + GRACE_MS - now);
};

/** Whether a student may still answer: while it is on, then the one question that was on the screen. Homework
 *  is never shut. `answered`: when each of their answers was given. */
export function mayAnswer(p: PracticeTimes, answered: readonly string[], now: number): boolean {
  const over = overAt(p);
  if (over === null || now < over) return true;
  return now < over + GRACE_MS && !answered.some((at) => Date.parse(at) > over + HEARD_MS);
}

/** "9:40"; never below "0:00". */
export function clockWords(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Where a student is in it. */
export type Place = "waiting" | "going" | "done";
export interface Placed {
  seatId: string;
  name: string;
  at: Place;
  /** Still in the class: what they did not finish can be sent to them. */
  here?: boolean;
  /** It has ended, and the answer on their screen may still come in. */
  finishing?: boolean;
}

/** Whether a name is the one looked for: every word typed starts a word of it, accents or not. */
export function isNamed(name: string, asked: string): boolean {
  const plain = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const words = plain(name).split(/[\s-]+/);
  return plain(asked)
    .split(/[\s-]+/)
    .filter(Boolean)
    .every((w) => words.some((x) => x.startsWith(w)));
}

export type Order = "accuracy" | "order";
export interface Scored {
  /** Its place in the set, from 1. */
  no: number;
  /** How many answered it, and how many were right. */
  asked: number;
  right: number;
}

/** The share right, 0 to 1; null when nobody answered it. */
export const shareOf = (q: Scored): number | null => (q.asked ? q.right / q.asked : null);

/** By accuracy, the lowest first and those nobody answered last; or as they were asked. */
export function ranked<T extends Scored>(questions: readonly T[], order: Order): T[] {
  const asked = [...questions].sort((a, b) => a.no - b.no);
  if (order === "order") return asked;
  return asked.sort((a, b) => (shareOf(a) ?? 2) - (shareOf(b) ?? 2));
}

/** How long after its time a practice nobody ended still opens on the class: the last answers come in. */
const LATE_MS = 30 * 60_000;
/** Whether its page shows the class (in it, or just out of time), rather than the results. */
export const isWatched = (p: PracticeTimes, now: number): boolean =>
  !p.practice_ended_at && (practiceEnds(p) ?? 0) + LATE_MS > now;

/** The questions to go over again, by their numbers, at most three: those most students missed first, and of two
 *  missed by as many the one done worst. The last questions of a practice reach few students, and one miss there
 *  says less than three on the first. */
export const missedMost = <T extends Scored>(questions: readonly T[]): T[] =>
  ranked(questions, "accuracy")
    .filter((q) => q.asked > q.right)
    .sort((a, b) => b.asked - b.right - (a.asked - a.right))
    .slice(0, 3);

export interface Tally {
  right: number;
  asked: number;
}
/** One student's practice, beside their earlier answers on the same skill. */
export interface Marked extends Tally {
  done: boolean;
  before: Tally;
}

/** How the class did, and whether it went up. */
export interface ClassMove {
  /** Percent right in the practice. */
  now: number;
  /** Percent right on the skill before it; null when there is too little to compare fairly. */
  before: number | null;
  /** How many of `of` students did better than before; `of` answered in it when there is no before. */
  up: number | null;
  of: number;
}

/** How far back "before" reaches, and how many of a student's latest answers it takes. */
export const BEFORE_DAYS = 60;
export const BEFORE_ANSWERS = 20;
/** Fewer answers than this, before or now, say nothing about a student. */
const FEWEST_ANSWERS = 4;
/** Fewer students than this say nothing about a class. */
const FEWEST_STUDENTS = 3;

/** The latest answers a student gave before a practice began, as "before" counts them. */
export function beforeOf(
  answers: readonly { at: string; correct: boolean }[],
  startedAt: string
): Tally {
  const start = Date.parse(startedAt);
  const latest = answers
    .map((a) => ({ at: Date.parse(a.at), correct: a.correct }))
    .filter((a) => a.at < start && a.at >= start - BEFORE_DAYS * 86_400_000)
    .sort((a, b) => b.at - a.at)
    .slice(0, BEFORE_ANSWERS);
  return { right: latest.filter((a) => a.correct).length, asked: latest.length };
}

/**
 * The class before and now, for the same students both times: those with at least 4 answers in the
 * practice and 4 on the skill before it. Each student counts once, however much they had practiced.
 * It is a comparison only when at least 3 students, and two in three of those who took part, have both;
 * otherwise it is the class's own percent and nothing is said about improving.
 */
export function classMove(students: readonly Marked[]): ClassMove | null {
  const here = students.filter((x) => x.asked > 0);
  if (!here.length) return null;
  const share = (x: Tally) => x.right / x.asked;
  const both = here.filter((x) => x.asked >= FEWEST_ANSWERS && x.before.asked >= FEWEST_ANSWERS);
  if (both.length < FEWEST_STUDENTS || both.length * 3 < here.length * 2) {
    const sum = (k: keyof Tally) => here.reduce((n, x) => n + x[k], 0);
    return {
      now: Math.round((sum("right") / sum("asked")) * 100),
      before: null,
      up: null,
      of: here.length,
    };
  }
  const mean = (of: (x: Marked) => number) =>
    Math.round((both.reduce((n, x) => n + of(x), 0) / both.length) * 100);
  return {
    now: mean(share),
    before: mean((x) => share(x.before)),
    up: both.filter((x) => share(x) > share(x.before)).length,
    of: both.length,
  };
}
