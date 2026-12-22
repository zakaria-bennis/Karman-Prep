// The status an outside tutor (the Tutor affiliate plan) writes to a student's parents. They book and
// hold their sessions outside Karman, so the tutor says when the session was; the rest is drafted in
// the founder's format (status.ts) from what the student's page already knows. It goes out from the
// tutor's own email: Karman has no address for these parents and writes to nobody. Pure, tested.
import { SKILLS72 } from "@/lib/skills/ids72";
import { draftStatus, type Status } from "./status";
import type { StudentView } from "./types";

/** The lengths a session may have, in minutes. */
export const LENGTHS = [30, 45, 60, 90, 120] as const;

export interface SessionTime {
  /** YYYY-MM-DD and HH:MM, as the tutor's own clock shows them. */
  day: string;
  time: string;
  minutes: number;
}

const NAMES: ReadonlySet<string> = new Set(SKILLS72.map((k) => k.name));

/** The skills of the homework still open that this tutor set. */
export const openSkills = (v: Pick<StudentView, "homework">): string[] =>
  v.homework
    .filter((h) => h.mine && h.state !== "done")
    .map((h) => h.title.replace(/^Practice: /, ""))
    .filter((name) => NAMES.has(name))
    .slice(0, 3);

/** The skills offered under "What you taught": the plan's, then what is worth teaching. */
export const offeredSkills = (v: Pick<StudentView, "plan" | "findings">): string[] =>
  [
    ...new Set([...v.plan.map((p) => p.skill), ...(v.findings?.teach ?? []).map((f) => f.name)]),
  ].slice(0, 6);

/** The ones ticked to start with: what was marked covered while going through questions. */
export const coveredSkills = (v: Pick<StudentView, "plan">): string[] =>
  v.plan.filter((p) => p.covered).map((p) => p.skill);

/** The draft, or null while the day or the time is not one. It names only the skills the tutor says
 *  they taught: with none, it says so little that nothing in it can be wrong. */
export function draftCodeStatus(
  v: Pick<StudentView, "first" | "findings" | "homework">,
  at: SessionTime,
  taught: readonly string[],
  tutorName: string,
  zone: string
): Status | null {
  const start = new Date(`${at.day}T${at.time}:00`);
  if (Number.isNaN(start.getTime())) return null;
  return draftStatus({
    first: v.first,
    tutorName,
    start: start.toISOString(),
    end: new Date(start.getTime() + at.minutes * 60_000).toISOString(),
    zone,
    covered: taught,
    reviewed: 0,
    priority: taught.length > 0 ? (v.findings?.teach ?? []).map((f) => f.name) : [],
    homework: openSkills(v),
    next: null,
  });
}
