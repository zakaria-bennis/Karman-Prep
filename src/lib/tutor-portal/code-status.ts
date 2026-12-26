// The status an outside tutor (the Tutor affiliate plan) writes to a student's parents. When the session was
// comes from their Schedule, or from the tutor; what was taught, from what they marked covered. The rest is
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
/** The most skills one status teaches, and the most homework it sets. */
export const MOST_TAUGHT = 4;
export const MOST_HOMEWORK = 3;

export interface SessionTime {
  /** YYYY-MM-DD and HH:MM, as the tutor's own clock shows them. */
  day: string;
  time: string;
  minutes: number;
}

const NAMES: ReadonlySet<string> = new Set(SKILLS72.map((k) => k.name));

/** The skills offered under "What you taught": the plan's, then what is worth teaching. */
export const offeredSkills = (v: Pick<StudentView, "plan" | "findings">): string[] =>
  [
    ...new Set([...v.plan.map((p) => p.skill), ...(v.findings?.teach ?? []).map((f) => f.name)]),
  ].slice(0, 6);

/** The ones ticked to start with: what was marked covered while going through mistakes. */
export const coveredSkills = (v: Pick<StudentView, "plan">): string[] =>
  v.plan.filter((p) => p.covered).map((p) => p.skill);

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
  /** ISO. */
  start: string;
  minutes: number;
  zone: string;
  taught: readonly string[];
  homework: readonly string[];
}

/** The session as the tutor's clock has it, or null while the day or the time is not one. */
export function startOf(at: SessionTime): string | null {
  const start = new Date(`${at.day}T${at.time}:00`);
  return Number.isNaN(start.getTime()) ? null : start.toISOString();
}

export function codeStatusInput(
  v: StudentView,
  at: CodeSession,
  tutorName: string,
  now = Date.now()
): StatusInput {
  return {
    first: v.first,
    tutorName,
    start: at.start,
    end: new Date(Date.parse(at.start) + at.minutes * 60_000).toISOString(),
    zone: at.zone,
    covered: at.taught.filter((t) => NAMES.has(t)),
    reviewed: 0,
    facts: statusFacts(v, now),
    homework: at.homework.filter((h) => NAMES.has(h)),
    due: dueFor(v.next?.at ?? null, now),
    next: v.next
      ? {
          start: v.next.at,
          end: new Date(
            Date.parse(v.next.at) + (v.next.minutes ?? at.minutes) * 60_000
          ).toISOString(),
        }
      : null,
  };
}

export const draftCodeStatus = (...args: Parameters<typeof codeStatusInput>): Status =>
  draftStatus(codeStatusInput(...args));
