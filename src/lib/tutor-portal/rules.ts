// The tutor portal's rules, pure so they are unit-tested (rules.test.ts):
//   slipOf       who is slipping
//   buildBrief   what a tutor reads before a session, built from the student's own work
//   noteDue      how long is left to send a finished session's status
//   statusLeft   the same, when that status is still asked for
import { notTaught } from "@/lib/attendance/rules";
import { savedTestDate } from "@/lib/dates/test-day";
import { realSatDate } from "@/lib/dates/upcoming-sat-dates";
import { CLASSES_MAY_MISS } from "@/lib/marketing/offer";
import type { Slip, Track, TutorSession } from "./types";

const DAY = 86_400_000;

/** The saved SAT date while it is still ahead or today, as the student's own page reads it (sat-dates.ts):
 *  one that has passed is no date, in the list as on the student's page. */
export const satDateOf = (saved: string | null, now: number): string | null =>
  saved ? savedTestDate(realSatDate(saved.slice(0, 10)), now) : null;

/** This many homeworks late, or this many days with no work, and a student is slipping (founder, 2026-12-30).
 *  The one rule: Today, Students, the class, the student's page and the tutor's email all read slipOf. */
export const LATE_HOMEWORKS = 2;
export const QUIET_DAYS = 5;

/**
 * Why a student is slipping, the most serious first, and the day it began (YYYY-MM-DD).
 *   classes   a cohort student has missed as many classes as the guarantee allows
 *   homework  LATE_HOMEWORKS homeworks past their day and not done
 *   quiet     nothing answered for QUIET_DAYS days. A student who has never answered counts from
 *             the day their account was made, so a new student is not quiet before QUIET_DAYS days
 *             have passed (tutor walk, 2026-12-01: day one read as slipping). For the same reason no day before
 *             they joined this tutor counts
 * A student their tutor marked as away is never slipping, and the quiet days count from the day they are
 * back.
 */
export function slipOf(
  s: {
    track: Track;
    lastActive: string | null;
    /** When they joined this tutor, or else when their account was made (ISO). Null: unknown, so never quiet for
     *  no answers. */
    joinedAt: string | null;
    /** The day each late homework was due (YYYY-MM-DD). */
    late: readonly string[];
    absences: number;
    /** The day they are back, passed or not. */
    awayUntil: string | null;
  },
  nowMs: number,
  /** The day it is for the tutor, who marks them as away. */
  today: string
): { slip: Slip; slipFrom: string | null; away: string | null } {
  if (s.awayUntil && s.awayUntil > today) return { slip: null, slipFrom: null, away: s.awayUntil };
  const is = (slip: Slip, from: number | null = null) => ({
    slip,
    slipFrom: from === null ? null : new Date(from).toISOString().slice(0, 10),
    away: null,
  });
  if (s.track === "cohort" && s.absences >= CLASSES_MAY_MISS) return is("classes");
  if (s.late.length >= LATE_HOMEWORKS)
    return is("homework", Date.parse([...s.late].sort()[LATE_HOMEWORKS - 1]) + DAY);
  const from = [s.lastActive, s.joinedAt].filter((x) => x !== null);
  if (from.length) {
    const since = Math.max(...[...from, ...(s.awayUntil ? [s.awayUntil] : [])].map(Date.parse));
    if (nowMs - since >= QUIET_DAYS * DAY) return is("quiet", since + QUIET_DAYS * DAY);
  }
  return is(null);
}

/** The words for a slip, as a tutor reads them on a row. */
export const SLIP_WORDS: Record<Exclude<Slip, null>, string> = {
  classes: "Missed classes",
  homework: "Homework late",
  quiet: "No work in 5 days",
};

/** "Away until Jan 7": the day they are back. */
export const awayWords = (until: string) =>
  `Away until ${new Date(`${until}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;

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

const PROMISED = "Planned last time";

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
      if (promised.includes(skill.toLowerCase())) add(skill, PROMISED);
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

/** The three to teach when the tutor has saved no plan: what they promised last time, then the
 *  findings (what is worth the most points), then whatever else the brief found. */
export function focusFrom(
  brief: readonly Focus[],
  teach: readonly { name: string; says: string }[]
): Focus[] {
  const promised = brief.filter((f) => f.why === PROMISED);
  const all = [...promised, ...teach.map((t) => ({ skill: t.name, why: t.says })), ...brief];
  return all.filter((f, i) => all.findIndex((x) => x.skill === f.skill) === i).slice(0, 3);
}

// ---------------------------------------------------------------------------------------------
// The status (drafted in ./status.ts)

/** Within the 24 hours the Private page promises for a session status. */
export const NOTE_HOURS = 24;

/** A finished session whose note has not gone out, and how long is left to send it (ms, may be
 *  negative once late). */
export function noteDue(endIso: string, sent: boolean, nowMs: number): number | null {
  const end = Date.parse(endIso);
  if (sent || end > nowMs) return null;
  return end + NOTE_HOURS * 3_600_000 - nowMs;
}

/** How far back a tutor's sessions are read: Pay lists them all, and its money waits for each one's status. */
export const LISTED_DAYS = 98;

/** What is still owed, the most urgent first: this week's by its deadline, then the older ones, the newest first. */
export const byUrgency = (a: number, b: number): number => {
  const old = (left: number) => left <= -7 * DAY;
  return old(a) !== old(b) ? +old(a) - +old(b) : old(a) ? b - a : a - b;
};

/** The same, for a session whose status is still asked for; else null. The one rule: Today, Schedule and Statuses all
 *  read it. An outside tutor's own can be written for two weeks (student.ts), and is asked for as long; a Private one
 *  for as long as Pay lists it, as it is paid once its status is sent. */
export function statusLeft(
  s: Pick<TutorSession, "kind" | "status" | "end" | "noteSent">,
  nowMs: number
): number | null {
  if (s.kind === "class" || notTaught(s.status)) return null;
  const left = noteDue(s.end, s.noteSent, nowMs);
  const days = s.kind === "own" ? 14 : LISTED_DAYS;
  return left !== null && Date.parse(s.end) > nowMs - days * DAY ? left : null;
}

/** Which way a tutor teaches a student. A student with Private sessions with this tutor is Private,
 *  even when also in a class (so the tutor is still asked for each session's status, and paid);
 *  otherwise a class member is Cohort. An affiliate tutor's students are by code. */
export function trackFor(
  kind: "staff" | "affiliate",
  privateWithMe: boolean,
  cohortId: string | null
): "private" | "cohort" | "code" {
  if (kind === "affiliate") return "code";
  if (privateWithMe) return "private";
  return cohortId ? "cohort" : "private";
}
