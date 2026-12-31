import "server-only";
// What several school pages read the same way: the member's classes with their students and homework,
// what to assign each class next, and the shapes the screens draw.
import { visibleClasses, type SchoolContext } from "@/lib/school/access";
import { SCHOOL_EXAM_LIMIT } from "@/lib/school/homework";
import { classMap, suggest, type Suggestion } from "@/lib/school/insights";
import { lessonFor } from "@/lib/school/teach";
import { dueWords } from "@/lib/school/piece";
import {
  loadClasses,
  type ClassAssignment,
  type ClassView,
  type SchoolRead,
} from "@/lib/school/roster";
import { DOMAINS72, target72 } from "@/lib/school/skills72";
import { loadMembers } from "@/lib/school/teachers";
import type { PastPractice } from "@/lib/school/practice";
import { centralDay } from "@/lib/student/homework-model";
import { skill72 } from "@/lib/skills/ids72";
import type { AssignKit, DomainList } from "./assignKit";
import { short, today as dayToday } from "./dates";
import type { PieceView } from "./Pieces";

export async function loadMine(ctx: SchoolContext, now = new Date()): Promise<SchoolRead> {
  return loadClasses(ctx.school.id, await visibleClasses(ctx), now);
}

/** The people a class can go to, for an admin; null for a teacher, whose new class is their own. */
export const teachersFor = async (ctx: SchoolContext) =>
  ctx.role === "admin"
    ? (await loadMembers(ctx.school.id)).map(({ userId, name }) => ({ userId, name }))
    : null;

/** A nudge is sent at most once in 20 hours (claim_school_nudges). */
const NUDGE_GAP = 20 * 3600_000;
export const canNudge = (nudgedAt: string | null, now: Date): boolean =>
  !nudgedAt || Date.parse(nudgedAt) < now.getTime() - NUDGE_GAP;

/** What to assign a class next, leaving out skills already on its open homework. */
export function suggestionsFor(
  view: ClassView,
  read: SchoolRead,
  now: Date,
  most = 3
): Suggestion[] {
  const today = dayToday(now);
  const open = new Set(
    view.assignments
      .filter(
        (a) =>
          a.kind === "skill_practice" && a.target_id && a.due_on >= today && !a.student_user_ids
      )
      .map((a) => target72(a.target_id!) ?? "")
  );
  const answers = view.students.map((st) => read.answers.get(st.userId) ?? []);
  const map = classMap(view.students);
  const after = suggest(map, answers, now, open, most);
  // the skill Today says to teach leads here too, for the same reason
  const lesson = lessonFor(answers, now);
  if (lesson.state !== "teach" || open.has(lesson.skillId)) return after;
  const { skillId, name, miss } = lesson;
  const domain = map.find((d) => d.skills.some((k) => k.id === skillId))?.label ?? "";
  return [
    { skillId, name, domain, right: 0, total: 0, below: 0, miss },
    ...after.filter((x) => x.skillId !== skillId),
  ].slice(0, most);
}

/** Why a skill is suggested, in a few words. */
export function why(sg: Suggestion, students: number): string {
  if (sg.miss) return `${sg.miss} of ${students} students miss this`;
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

/** A practice done in class, among the homework behind it: it opens its results. */
export function practicePiece(
  { row, done }: PastPractice,
  view: ClassView,
  { withClass = false }: { withClass?: boolean } = {}
): PieceView {
  const day = `In class, ${short(centralDay(row.practice_started_at))}`;
  return {
    id: row.id,
    title: plainTitle(row.title),
    kind: kindOfWork(row),
    test: false,
    line: withClass ? `${view.cls.name}, ${day[0].toLowerCase()}${day.slice(1)}` : day,
    done,
    of: Math.max(done, view.students.length),
    late: false,
    href: `/school/classes/${row.class_id}/practice/${row.id}`,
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
