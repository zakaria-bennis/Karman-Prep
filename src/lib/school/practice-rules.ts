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
