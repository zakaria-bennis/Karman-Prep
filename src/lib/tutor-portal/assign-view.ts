// The tutor's Assign screen as plain data (founder, 2026-12-19): the whole class or one student from
// the list, their weak spots, and the exam to take next. Pure; read on the server by assign.ts.
import { dayKeyIn } from "@/lib/daily-ten/day";
import { addDayKey } from "@/lib/dates/calendar-days";
import { SKILLS72, currentSkillId, isSkill72Id, skill72 } from "@/lib/skills/ids72";

/** A skill offered as homework: one of the skills. */
export interface AssignSkill {
  id: string;
  name: string;
  /** A whole class: how many students have it as a weak spot. */
  students: number | null;
}

export interface AssignStudent {
  /** users.id */
  id: string;
  clerkId: string;
  name: string;
  first: string;
  /** Their own clock, when it is known: the day their next session is on goes by it. */
  zone?: string | null;
  /** Their latest full-length exam (the stored form, src/lib/exams/placement.ts). */
  last: { total: number; form: number | null } | null;
  /** The score they started with: the official start, or else their first exam. */
  start: number | null;
  weak: AssignSkill[];
  /** The exam the weak spots come from; null when they come from recent practice. */
  weakFrom: number | null;
  /** Exams already started, and exams their plan does not open. */
  taken: number[];
  locked: number[];
  /** The exam they take next: the tutor's open choice, or the usual order. */
  next: number | null;
  /** Work this tutor (or another) set that is still open. */
  open: {
    id: string;
    title: string;
    dueOn: string | null;
    /** The skill it is, when it is one. */
    skillId?: string;
  }[];
}

export interface AssignGroup {
  /** The class's latest exam: the one finished most recently by anyone in it. */
  lastForm: number | null;
  /** The average total of the students who finished that exam, and how many did. */
  average: number | null;
  finished: number;
  weak: AssignSkill[];
  /** The next exam for the class: the first in order nobody has started. */
  next: number | null;
  /** Exams every student has started. */
  taken: number[];
}

export interface AssignView {
  /** The twenty, in the order shown. */
  forms: number[];
  students: AssignStudent[];
  /** Set for a class. */
  group: AssignGroup | null;
}

/** The day work is due to be gone over in the next session: that session's day by the student's own clock (a class: the
 *  first of its students' days), and never the day it is given (tasks.ts). `put`: moved to tomorrow for that. */
export function dueForNext(
  at: string,
  zones: readonly (string | null | undefined)[],
  now: number,
  /** The tutor's, for a student whose clock isn't known. */
  mine = Intl.DateTimeFormat().resolvedOptions().timeZone
): { day: string; put: boolean } {
  const all = (zones.length ? zones : [mine]).map((z) => z || mine);
  const session = all.map((z) => dayKeyIn(new Date(at), z)).sort()[0];
  const tomorrow = all
    .map((z) => addDayKey(dayKeyIn(new Date(now), z), 1))
    .sort()
    .at(-1)!;
  return { day: session > tomorrow ? session : tomorrow, put: session < tomorrow };
}

/** The most students one list holds: every seat of a tutor plan (offer.ts maxStudents), or a Karman tutor's many. */
export const ASSIGN_MAX = 60;

/** Most weak spots listed for one student or one class. */
export const WEAK_MAX = 5;

/**
 * A student's weak spots as skills that can be assigned: the latest exam's costliest skills first
 * (they are what the exam ending calls Reinforce), then skills that dropped or stalled in practice.
 */
export function weakSpots(input: {
  reinforce: readonly { skillId: string }[];
  weakest: readonly { skill: string }[];
  max?: number;
}): AssignSkill[] {
  const ids: string[] = [];
  for (const r of input.reinforce) if (isSkill72Id(r.skillId)) ids.push(currentSkillId(r.skillId));
  for (const w of input.weakest) {
    const found = SKILLS72.find((s) => s.name === w.skill);
    if (found) ids.push(found.id);
  }
  return [...new Set(ids)].slice(0, input.max ?? WEAK_MAX).map((id) => ({
    id,
    name: skill72(id)!.name,
    students: null,
  }));
}

/** What the whole-class view shows, from its students. */
export function groupOf(
  students: readonly (AssignStudent & { lastAt?: string | null })[],
  forms: readonly number[]
): AssignGroup {
  // the class's latest exam: the form finished most recently
  const latest = [...students]
    .filter((s) => s.last?.form != null && s.lastAt)
    .sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""))[0];
  const lastForm = latest?.last?.form ?? null;
  const totals = students.filter((s) => lastForm !== null && s.last?.form === lastForm);
  const count = new Map<string, number>();
  for (const s of students) for (const w of s.weak) count.set(w.id, (count.get(w.id) ?? 0) + 1);
  const weak = [...count]
    .sort((a, b) => b[1] - a[1])
    .slice(0, WEAK_MAX)
    .map(([id, n]) => ({ id, name: skill72(id)!.name, students: n }));
  const anyone = new Set(students.flatMap((s) => s.taken));
  return {
    lastForm,
    average: totals.length
      ? Math.round(totals.reduce((n, s) => n + s.last!.total, 0) / totals.length / 10) * 10
      : null,
    finished: totals.length,
    weak,
    next: forms.find((form) => !anyone.has(form)) ?? null,
    taken: forms.filter(
      (form) => students.length > 0 && students.every((s) => s.taken.includes(form))
    ),
  };
}

/** Two letters for a person: first and last name, or the first two letters of a single name. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  const two = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0];
  return two.toUpperCase();
}
