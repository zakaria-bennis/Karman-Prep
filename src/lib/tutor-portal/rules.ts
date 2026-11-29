// The tutor portal's rules, pure so they are unit-tested (rules.test.ts):
//   slipOf       who is falling behind what the guarantee asks of them
//   buildBrief   what a tutor reads before a session, built from the student's own work
//   draftNote    the parent's note after a session, drafted from what was covered
import { GUARANTEE, MARCH_PROGRAM } from "@/lib/marketing/offer";
import type { Slip, Track } from "./types";

const DAY = 86_400_000;

/** No practice for this many days reads as gone quiet. */
export const QUIET_DAYS = 5;

/** Classes a cohort student may miss and still keep the guarantee. */
export const CLASSES_TO_SPARE = MARCH_PROGRAM.totalClasses - GUARANTEE.minClassesAttended;

/**
 * Why a student is slipping, the most serious first, or null.
 *   classes   a cohort student has missed as many classes as the guarantee allows
 *   homework  under the guarantee's share of the homework done (once there is some to count)
 *   quiet     nothing answered for QUIET_DAYS days
 */
export function slipOf(
  s: {
    track: Track;
    lastActive: string | null;
    homeworkDone: number;
    homeworkDue: number;
    absences: number;
  },
  nowMs: number
): Slip {
  if (s.track === "cohort" && s.absences >= CLASSES_TO_SPARE) return "classes";
  if (s.homeworkDue >= 2 && (s.homeworkDone / s.homeworkDue) * 100 < GUARANTEE.practicePct)
    return "homework";
  if (!s.lastActive || nowMs - Date.parse(s.lastActive) > QUIET_DAYS * DAY) return "quiet";
  return null;
}

/** The words for a slip, as a tutor reads them on a row. */
export const SLIP_WORDS: Record<Exclude<Slip, null>, string> = {
  classes: "Missed classes",
  homework: "Homework behind",
  quiet: "Gone quiet",
};

// ---------------------------------------------------------------------------------------------
// The brief

/** One answer, as the Mistake Log keeps it (RealSitting's asked, with the sitting's day). */
export type BriefAnswer = {
  id: string;
  questionId?: string;
  day: number;
  skill: string;
  right: boolean;
  flagged: boolean;
  seconds: number;
};

/** Something to teach today, and the reason in a few words. */
export type Focus = { skill: string; why: string };

export interface Brief {
  /** Answers since the last session. */
  answered: number;
  right: number;
  /** Days with any practice since the last session. */
  days: number;
  /** Missed since the last session, flagged first, then the most-missed skill first. Ids. */
  queue: string[];
  /** Up to three skills for today. */
  focus: Focus[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The pre-session brief. `since` is the day index of the last session (answers on or after it
 * count as new); null counts the last 14 days. `promised` is what the tutor said they would cover
 * this time (the last note's "Next time"), matched to skills by name. `reinforce` is the last
 * exam's costliest skills; `weakest` the skills that dropped or stalled.
 */
export function buildBrief(input: {
  answers: readonly BriefAnswer[];
  today: number;
  since: number | null;
  promised: string | null;
  reinforce: readonly { name: string; points: number }[];
  weakest: readonly { skill: string; reason: "Dropped" | "Stalled"; recent: number }[];
  maxQueue?: number;
}): Brief {
  const from = input.since ?? input.today - 14;
  const recent = input.answers.filter((a) => a.day >= from);
  const missed = recent.filter((a) => !a.right);
  const misses = new Map<string, { missed: number; all: number }>();
  for (const a of recent) {
    const t = misses.get(a.skill) ?? { missed: 0, all: 0 };
    t.all++;
    if (!a.right) t.missed++;
    misses.set(a.skill, t);
  }
  const queue = [...missed]
    .sort(
      (a, b) =>
        Number(b.flagged) - Number(a.flagged) ||
        (misses.get(b.skill)?.missed ?? 0) - (misses.get(a.skill)?.missed ?? 0) ||
        b.day - a.day
    )
    .slice(0, input.maxQueue ?? 12)
    .map((a) => a.id);

  const focus: Focus[] = [];
  const add = (skill: string, why: string) => {
    if (focus.length < 3 && !focus.some((f) => f.skill === skill)) focus.push({ skill, why });
  };
  // 1. what the tutor promised last time, when it names a skill the student has
  const promised = (input.promised ?? "").toLowerCase();
  if (promised)
    for (const skill of new Set(input.answers.map((a) => a.skill)))
      if (promised.includes(skill.toLowerCase())) add(skill, "Promised last time");
  // 2. the most missed since last time
  const missedMost = [...misses.entries()]
    .filter(([, t]) => t.missed > 0)
    .sort((a, b) => b[1].missed - a[1].missed || a[0].localeCompare(b[0]));
  missedMost
    .filter(([, t]) => t.missed >= 2)
    .forEach(([skill, t]) => add(skill, `Missed ${t.missed} of ${t.all}`));
  // 3. the last exam's costliest skill
  for (const r of input.reinforce)
    if (r.points > 0) add(r.name, `Cost ${r.points} points on the exam`);
  // 4. a drop or a stall
  for (const w of input.weakest)
    add(
      w.skill,
      w.reason === "Dropped" ? `Down to ${w.recent}% right` : `Stuck at ${w.recent}% right`
    );
  // 5. with room left, anything missed once since last time
  missedMost.forEach(([skill, t]) => add(skill, `Missed ${t.missed} of ${t.all}`));

  return {
    answered: recent.length,
    right: recent.length - missed.length,
    days: new Set(recent.map((a) => a.day)).size,
    queue,
    focus,
  };
}

// ---------------------------------------------------------------------------------------------
// The parent's note

const dayWords = (iso: string, zone: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: zone,
  });

const list = (items: readonly string[]) =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/**
 * The note a parent reads after a session, drafted for the tutor to edit. Short: what was covered,
 * the homework, the next session. The first line is left for the tutor's own word on how it went.
 */
export function draftNote(input: {
  first: string;
  covered: readonly string[];
  reviewed: number;
  homework: readonly string[];
  nextAt: string | null;
  zone: string;
}): string {
  const lines: string[] = [];
  if (input.covered.length > 0)
    lines.push(`Today ${input.first} and I worked on ${list(input.covered)}.`);
  if (input.reviewed > 0)
    lines.push(
      `We went through ${plural(input.reviewed, "question")} ${input.first} had missed since last time.`
    );
  lines.push(
    input.homework.length > 0
      ? `Homework: ${list(input.homework)}.`
      : "No new homework this time; the Daily 10 keeps going."
  );
  if (input.nextAt) lines.push(`Next session: ${dayWords(input.nextAt, input.zone)}.`);
  return lines.join("\n");
}

/** Within the 24 hours the Private page promises for a session status. */
export const NOTE_HOURS = 24;

/** A finished session whose note has not gone out, and how long is left to send it (ms, may be
 *  negative once late). */
export function noteDue(endIso: string, sent: boolean, nowMs: number): number | null {
  const end = Date.parse(endIso);
  if (sent || end > nowMs) return null;
  return end + NOTE_HOURS * 3_600_000 - nowMs;
}
