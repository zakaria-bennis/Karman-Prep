/*
 * What the school's Today says: which one skill to teach a class, and which few students need their
 * teacher. Pure arithmetic over practice answers; no question text reaches here.
 *
 *   lessonFor      the skill enough of the class misses, or that none does, or that it is too early
 *   sharedMistake  the wrong answer many gave on one homework question
 *   slipOf         a student well under last week
 *   isQuiet        a student without practice for a week
 *   needsYou       at most four rows: who is slipping, then who has gone quiet
 */
import type { PracticeAnswer } from "@/lib/progress-glance/levels";
import { skill72 } from "@/lib/skills/ids72";
import { DAY, tally, type Week } from "./insights";

/** A skill is missed as the portal counts it (stuckOn): over 14 days, 4 tries and under half right. */
const WINDOW_DAYS = 14;
const MIN_TRIES = 4;

/** How many students make a lesson for the class: one in three, and never fewer than three. */
export const lessonBar = (students: number): number => Math.max(3, Math.ceil(students / 3));

export type Lesson =
  | { state: "teach"; skillId: string; name: string; miss: number }
  /** Enough of the class practiced skills enough, more than one, and no one is missed by enough of them. */
  | { state: "calm" }
  /** Too few practiced in the last two weeks, or too little, or one skill alone, for a week to be judged by. */
  | { state: "early"; practiced: number };

/** The one skill to teach a class, from each of its students' answers. The most missed wins; a tie
 *  goes to the lower share right across those who miss it. */
export function lessonFor(
  answersByStudent: readonly (readonly PracticeAnswer[])[],
  now: Date
): Lesson {
  const since = now.getTime() - WINDOW_DAYS * DAY;
  const bar = lessonBar(answersByStudent.length);
  const skills = new Map<string, { miss: number; right: number; total: number }>();
  let practiced = 0;
  /** Students with a skill tried enough to say anything about. */
  let known = 0;
  /** The skills somebody has tried that much. */
  const tried = new Set<string>();
  for (const answers of answersByStudent) {
    if (answers.some((a) => Date.parse(a.at) >= since)) practiced += 1;
    const tries = tally(answers, since);
    const enough = [...tries].flatMap(([id, t]) => (t.total >= MIN_TRIES ? id : []));
    if (enough.length) known += 1;
    for (const id of enough) tried.add(id);
    for (const [id, t] of tries) {
      if (t.total < MIN_TRIES || t.right * 2 >= t.total) continue;
      const row = skills.get(id) ?? { miss: 0, right: 0, total: 0 };
      row.miss += 1;
      row.right += t.right;
      row.total += t.total;
      skills.set(id, row);
    }
  }
  if (known < bar) return { state: "early", practiced };
  const [top] = [...skills.entries()]
    .filter(([, t]) => t.miss >= bar)
    .sort(([, a], [, b]) => b.miss - a.miss || a.right / a.total - b.right / b.total);
  // after one piece of homework there is only its skill to speak of, and some miss it
  if (!top)
    return tried.size < 2 && skills.size ? { state: "early", practiced } : { state: "calm" };
  const [skillId, { miss }] = top;
  return { state: "teach", skillId, name: skill72(skillId)?.name ?? skillId, miss };
}

export interface SharedMistake {
  /** The choice, from 0; -1 for a typed answer. */
  picked: number;
  /** The answer as they gave it. */
  given: string;
  count: number;
}

/** The wrong answer that at least three students, and at least half of all who missed the question, gave: the
 *  same choice, or the same words typed. A question left empty is no mistake to share. */
export function sharedMistake(
  missed: readonly { picked: number; given: string }[]
): SharedMistake | null {
  const by = new Map<string, SharedMistake>();
  for (const { picked, given } of missed) {
    const said = given.trim();
    if (picked < 0 && !said) continue;
    const key = picked < 0 ? said : `choice ${picked}`;
    const had = by.get(key);
    by.set(key, { picked, given: said, count: (had?.count ?? 0) + 1 });
  }
  const [top] = [...by.values()].sort((a, b) => b.count - a.count);
  return top && top.count >= 3 && top.count * 2 >= missed.length ? top : null;
}

export interface Slip {
  /** Shares right, 0 to 100: the seven days before the last seven, and the last seven. */
  from: number;
  to: number;
}

/** A student 20 points or more under the week before, with at least 20 answers in both weeks. */
export function slipOf(answers: readonly PracticeAnswer[], now: Date): Slip | null {
  const share = (fromDays: number, toDays: number): number | null => {
    const start = now.getTime() - fromDays * DAY;
    const end = now.getTime() - toDays * DAY;
    const week = answers.filter((a) => {
      const t = Date.parse(a.at);
      return t > start && t <= end;
    });
    if (week.length < 20) return null;
    return Math.round((week.filter((a) => a.correct).length / week.length) * 100);
  };
  const from = share(14, 7);
  const to = share(7, 0);
  return from !== null && to !== null && from - to >= 20 ? { from, to } : null;
}

/** A student who came this lately has not gone quiet yet. */
const NEW_DAYS = 3;
export const isNew = (at: string, now: Date): boolean =>
  now.getTime() - Date.parse(at) <= NEW_DAYS * DAY;

/** No practice in the last seven days, counted as the class pages count them (weekOf); not a student who is
 *  new at the school. */
export const isQuiet = (s: { week: Pick<Week, "answered">; sinceAt: string }, now: Date): boolean =>
  s.week.answered === 0 && !isNew(s.sinceAt, now);

export interface Watched {
  seatId: string;
  classId: string;
  userId: string;
  quiet: boolean;
  lastPracticedAt: string | null;
  slip: Slip | null;
}

/** Rows on Today; more than this and a teacher reads none of them. */
export const MOST_ROWS = 4;

/**
 * Who needs their teacher, in at most four rows: the students slipping most, then the quiet ones (no
 * practice for seven days), the longest quiet first. When they do not all fit, the quiet ones become
 * one row together. A student in two classes is one person.
 */
export function needsYou<T extends Watched>(all: readonly T[]): { rows: T[]; together: T[] } {
  const seen = new Set<string>();
  const once = all.filter((x) => !seen.has(x.userId) && seen.add(x.userId));
  const slipping = once
    .filter((x) => x.slip)
    .sort((a, b) => b.slip!.from - b.slip!.to - (a.slip!.from - a.slip!.to));
  // a student who slips has practiced in the last seven days, so nobody is in both
  const quiet = once
    .filter((x) => !x.slip && x.quiet)
    .sort((a, b) => (a.lastPracticedAt ?? "").localeCompare(b.lastPracticedAt ?? ""));
  if (slipping.length + quiet.length <= MOST_ROWS)
    return { rows: [...slipping, ...quiet], together: [] };
  // one quiet student is a name, not a group
  if (quiet.length < 2)
    return { rows: [...slipping.slice(0, MOST_ROWS - quiet.length), ...quiet], together: [] };
  return { rows: slipping.slice(0, MOST_ROWS - 1), together: quiet };
}
