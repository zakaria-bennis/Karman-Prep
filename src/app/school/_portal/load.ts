import { standOf } from "@/lib/play/mastery";
import "server-only";
// What several school pages read the same way: the member's classes with their students and homework,
// what to assign each class next, and the shapes the screens draw.
import { visibleClasses, type SchoolContext } from "@/lib/school/access";
import { SCHOOL_EXAM_LIMIT } from "@/lib/school/homework";
import { classMap, suggest, type Suggestion } from "@/lib/school/insights";
import { dueWords } from "@/lib/school/piece";
import {
  loadClasses,
  type ClassAssignment,
  type ClassView,
  type SchoolRead,
} from "@/lib/school/roster";
import { DOMAINS72, target72 } from "@/lib/school/skills72";
import { skill72 } from "@/lib/skills/ids72";
import type { AssignKit, DomainList } from "./assignKit";
import { agoIn, today as dayToday } from "./dates";
import type { PieceView } from "./Pieces";
import type { StudentCard } from "./StudentOpen";

export async function loadMine(ctx: SchoolContext, now = new Date()): Promise<SchoolRead> {
  return loadClasses(ctx.school.id, await visibleClasses(ctx), now);
}

/** A nudge is sent at most once in 20 hours (claim_school_nudges). */
const NUDGE_GAP = 20 * 3600_000;
export const canNudge = (nudgedAt: string | null, now: Date): boolean =>
  !nudgedAt || Date.parse(nudgedAt) < now.getTime() - NUDGE_GAP;

/** What to assign a class next, leaving out skills already on its open homework. */
export function suggestionsFor(view: ClassView, read: SchoolRead, now: Date): Suggestion[] {
  const today = dayToday(now);
  const open = new Set(
    view.assignments
      .filter(
        (a) =>
          a.kind === "skill_practice" && a.target_id && a.due_on >= today && !a.student_user_ids
      )
      .map((a) => target72(a.target_id!) ?? "")
  );
  return suggest(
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

export const DOMAIN_LIST: DomainList[] = DOMAINS72.map((d) => ({
  id: d.id,
  label: d.label,
  math: d.section === "Math",
  skills: d.skills,
}));

/** Everything the Assign sheet needs: the classes, their students' levels, and what to suggest. */
export function assignKit(read: SchoolRead, now: Date): AssignKit {
  return {
    today: dayToday(now),
    domains: DOMAIN_LIST,
    examNote: SCHOOL_EXAM_LIMIT === null ? null : `Each seat includes ${SCHOOL_EXAM_LIMIT}`,
    classes: read.classes.map((v) => ({
      id: v.cls.id,
      name: v.cls.name,
      students: v.students.map((st) => ({
        seatId: st.seatId,
        name: st.name,
        levels: st.domains.flatMap((d) => d.skills.map((k) => k.level)).join(""),
      })),
      suggestions: suggestionsFor(v, read, now).map((sg) => ({
        skillId: sg.skillId,
        name: sg.name,
        why: why(sg, v.students.length),
      })),
    })),
  };
}

const lineOf = (st: ClassView["students"][number], now: Date): string => {
  if (st.stuck) return st.stuck.name;
  if (!st.lastPracticedAt) return "Not started";
  return st.need === "steady"
    ? `Practiced ${agoIn(st.lastPracticedAt, now)}`
    : `No practice since ${agoIn(st.lastPracticedAt, now)}`;
};

/** A class's students as their rows show them, whoever needs the teacher first. */
export function cardsFor(view: ClassView, now: Date): StudentCard[] {
  const order = { stuck: 0, idle: 1, new: 2, steady: 3 } as const;
  const today = dayToday(now);
  return [...view.students]
    .sort((a, b) => order[a.need] - order[b.need] || a.name.localeCompare(b.name))
    .map((st) => {
      const last = [...st.exams].reverse().find((e) => e.completedAt && e.total !== null);
      return {
        seatId: st.seatId,
        classId: view.cls.id,
        className: view.cls.name,
        name: st.name,
        firstName: st.firstName,
        need: st.need,
        line: lineOf(st, now),
        week: st.week,
        stuck: st.stuck,
        domains: st.domains.map((d) => ({
          math: d.section === "Math",
          skills: d.skills.map((k) => ({ name: k.name, ...standOf(k) })),
        })),
        homework: view.assignments
          .filter((a) => a.id in st.done)
          .map((a) => ({
            id: a.id,
            title: plainTitle(a.title),
            due: capital(dueWords(a.due_on, today)),
            state: st.done[a.id] ? "done" : a.due_on < today ? "late" : "open",
          })),
        exam: last ? { total: last.total!, when: agoIn(last.completedAt, now) } : null,
        nudged: st.nudgedAt ? agoIn(st.nudgedAt, now) : null,
        canNudge: canNudge(st.nudgedAt, now),
      };
    });
}

/** The side of the SAT a piece of homework is on, which gives it its color, as the student sees it. */
export function kindOfWork(a: Pick<ClassAssignment, "kind" | "target_id">): PieceView["kind"] {
  if (a.kind === "domain_quiz")
    return DOMAINS72.find((d) => d.id === a.target_id)?.section === "Math" ? "math" : "rw";
  const skill = a.target_id ? skill72(target72(a.target_id) ?? "") : undefined;
  return !skill ? "mixed" : skill.section === "Math" ? "math" : "rw";
}

const capital = (words: string): string => words[0].toUpperCase() + words.slice(1);

/** "Linear functions" for "Practice: Linear functions": among homework, a skill set needs no label. */
export const plainTitle = (title: string): string => title.replace(/^Practice: /, "");

/** One piece of homework as a list draws it. */
export function pieceOf(
  a: ClassAssignment,
  view: ClassView,
  now: Date,
  { withClass = false }: { withClass?: boolean } = {}
): PieceView {
  const today = dayToday(now);
  const due = dueWords(a.due_on, today);
  return {
    id: a.id,
    title: plainTitle(a.title),
    kind: kindOfWork(a),
    test: a.kind === "full_length_test",
    line: [
      withClass ? view.cls.name : null,
      a.student_user_ids ? `${a.of} ${a.of === 1 ? "student" : "students"}` : null,
      withClass || a.student_user_ids ? due : capital(due),
    ]
      .filter(Boolean)
      .join(", "),
    done: a.done,
    of: a.of,
    late: a.due_on < today && a.done < a.of,
  };
}

/** Where students go: the site's address without its https. */
export const siteHost = (): string =>
  (process.env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com")
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");

/** The link a student opens to join: the code is filled in for them after they sign in. */
export function joinLink(code: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com").replace(/\/$/, "");
  return `${base}/join/class?code=${code}`;
}
