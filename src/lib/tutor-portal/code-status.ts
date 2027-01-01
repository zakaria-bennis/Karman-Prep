// The status an outside tutor (the Tutor affiliate plan) writes to a student's parents. When the session was
// comes from their Schedule, or from the tutor; what was taught, from Zoom's transcript alone. The rest is
// drafted in the founder's way (status.ts) from what the student's page already knows: the last
// exam, what is weak, what is improving, the homework done and the homework set with it. Pure, tested.
import { SKILLS72 } from "@/lib/skills/ids72";
import { choosePicks, homeworkCandidates, type Pick as HomeworkPick } from "./homework-rec";
import { draftStatus, type Status, type StatusInput } from "./status";
import { homeworkName, statusFacts } from "./status-facts";
import { dueFor } from "./tasks";
import type { StudentView } from "./types";

/** The lengths a session may have, in minutes. */
export const LENGTHS = [30, 45, 60, 90, 120] as const;
/** The most homework one status sets. */
export const MOST_HOMEWORK = 3;

export interface SessionTime {
  /** YYYY-MM-DD and HH:MM, as the tutor's own clock shows them. */
  day: string;
  time: string;
  minutes: number;
}

const NAMES: ReadonlySet<string> = new Set(SKILLS72.map((k) => k.name));

/** Homework worth setting after teaching these, each with its reason, and the ones to start with. */
export function homeworkFor(
  v: Pick<StudentView, "student" | "exam" | "homework">,
  taught: readonly string[]
): { offered: HomeworkPick[]; picks: string[] } {
  const open = v.homework.filter((h) => h.state !== "done");
  const offered = homeworkCandidates({
    taught,
    week: (v.student.sittings ?? [])
      .filter((x) => x.day >= v.student.days - 6)
      .flatMap((x) => x.asked.map((q) => ({ skill: q.skill, right: q.right, seconds: q.seconds }))),
    costly: v.exam?.costly ?? [],
    open: open.map((h) => homeworkName(h.title)),
  });
  const late = open.filter((h) => h.state === "late").length;
  return { offered, picks: choosePicks(offered, late).map((p) => p.skill) };
}

export interface CodeSession {
  /** ISO; null about no session, and then the status has no line of when it was. */
  start: string | null;
  minutes: number;
  zone: string;
  taught: readonly string[];
  homework: readonly string[];
}

/** The session as the tutor's clock has it, or null while the day or the time is not one. */
export function startOf(at: SessionTime): string | null {
  // some browsers read a date out of an empty day and time
  if (!at.day || !at.time) return null;
  const start = new Date(`${at.day}T${at.time}:00`);
  return Number.isNaN(start.getTime()) ? null : start.toISOString();
}

/** What stands in the way of sending a status about this time, or null. `asked`: it is about a session on the Schedule,
 *  so it needs its day; a letter about none gives one only if the tutor does. */
export function timeProblem(at: SessionTime, asked: boolean, now = Date.now()): string | null {
  const start = startOf(at);
  if (start) return Date.parse(start) > now ? NOT_YET : null;
  return asked || at.day || at.time ? "Add the day and time of the session first." : null;
}
export const NOT_YET = "That day and time are still to come. Put in when the session was.";

/** The student's next session with this tutor, as the status tells of it. */
export function nextOf(v: Pick<StudentView, "code">): StatusInput["next"] {
  const next = v.code?.next;
  if (!next) return null;
  const end = Date.parse(next.at) + next.minutes * 60_000;
  return { start: next.at, end: new Date(end).toISOString() };
}

export function codeStatusInput(
  v: StudentView,
  at: CodeSession,
  tutorName: string,
  now = Date.now()
): StatusInput {
  const start = at.start ?? new Date(now).toISOString();
  return {
    first: v.first,
    tutorName,
    start,
    end: new Date(Date.parse(start) + at.minutes * 60_000).toISOString(),
    zone: at.zone,
    covered: at.taught.filter((t) => NAMES.has(t)),
    reviewed: 0,
    facts: statusFacts(v, now),
    homework: at.homework.filter((h) => NAMES.has(h)),
    due: dueFor(v.code?.next?.at ?? null, now, at.zone),
    next: nextOf(v),
  };
}

export function draftCodeStatus(...args: Parameters<typeof codeStatusInput>): Status {
  const draft = draftStatus(codeStatusInput(...args));
  return args[1].start
    ? draft
    : { ...draft, text: draft.text.replace(/^Session Duration\n\n.*\n\n/, "") };
}
