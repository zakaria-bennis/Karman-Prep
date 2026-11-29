import "server-only";
// What several school pages read the same way: the member's classes with their students and homework,
// each class's suggested next skill, and the lists the assign sheet needs.
import { visibleClasses, type SchoolContext } from "@/lib/school/access";
import { SCHOOL_EXAM_LIMIT } from "@/lib/school/homework";
import { classMap, weakest, type Suggestion } from "@/lib/school/insights";
import { loadClasses, type ClassView, type SchoolRead } from "@/lib/school/roster";
import { DOMAINS72, target72 } from "@/lib/school/skills72";
import type { AssignClass, DomainList } from "./AssignSheet";
import { ago, due } from "./dates";
import type { StudentCard } from "./Students";

export async function loadMine(ctx: SchoolContext, now = new Date()): Promise<SchoolRead> {
  return loadClasses(ctx.school.id, await visibleClasses(ctx), now);
}

/** The class's next skill: its weakest, leaving out skills already on its open homework. */
export function suggestionFor(view: ClassView, read: SchoolRead, now: Date): Suggestion | null {
  const today = now.toISOString().slice(0, 10);
  const open = new Set(
    view.assignments
      .filter((a) => a.kind === "skill_practice" && a.target_id && a.due_on >= today)
      .map((a) => target72(a.target_id!) ?? "")
  );
  return weakest(
    classMap(view.students),
    view.students.map((st) => read.answers.get(st.userId) ?? []),
    now,
    open
  );
}

/** Why a skill is suggested, in a few words. */
export function why(sg: Suggestion, students: number): string {
  if (sg.total > 0) return `${sg.right} of ${sg.total} right lately`;
  return `${sg.below} of ${students} still learning it`;
}

export function assignClasses(read: SchoolRead, now: Date): AssignClass[] {
  return read.classes.map((v) => {
    const sg = suggestionFor(v, read, now);
    return {
      id: v.cls.id,
      name: v.cls.name,
      suggestion: sg
        ? { skillId: sg.skillId, name: sg.name, why: why(sg, v.students.length) }
        : null,
    };
  });
}

export const DOMAIN_LIST: DomainList[] = DOMAINS72.map((d) => ({
  id: d.id,
  label: d.label,
  skills: d.skills,
}));

export const EXAM_NOTE: string | null =
  SCHOOL_EXAM_LIMIT === null
    ? null
    : `Their next practice SAT. Each seat includes ${SCHOOL_EXAM_LIMIT}.`;

/** A class's students as their rows and sheets show them. */
export function cardsFor(view: ClassView, now: Date): StudentCard[] {
  const gap = now.getTime() - 20 * 3600_000;
  return view.students.map((st) => {
    const last = [...st.exams].reverse().find((e) => e.completedAt && e.total !== null);
    return {
      seatId: st.seatId,
      name: st.name,
      firstName: st.firstName,
      need: st.need,
      line: st.stuck
        ? `Stuck on ${st.stuck.name}`
        : st.need === "new"
          ? "Joined, not started yet"
          : `Practiced ${ago(st.lastPracticedAt, now).toLowerCase()}`,
      week: st.week,
      percent: st.percent,
      stuck: st.stuck,
      domains: st.domains.map((d) => ({
        id: d.id,
        label: d.label,
        skills: d.skills.map((k) => ({ name: k.name, level: k.level })),
      })),
      homework: view.assignments.map((a) => ({
        title: a.title,
        due: due(a.due_on, now),
        done: Boolean(st.done[a.id]),
      })),
      lastExam: last
        ? { total: last.total!, when: ago(last.completedAt, now).toLowerCase() }
        : null,
      nudged: st.nudgedAt ? ago(st.nudgedAt, now).toLowerCase() : null,
      canNudge: !st.nudgedAt || Date.parse(st.nudgedAt) < gap,
    };
  });
}

/** The link a student opens to join: the code is filled in for them after they sign in. */
export function joinLink(code: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com").replace(/\/$/, "");
  return `${base}/join/class?code=${code}`;
}
