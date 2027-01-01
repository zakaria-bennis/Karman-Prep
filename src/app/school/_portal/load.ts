import "server-only";
// What several school pages read the same way: the member's classes with their students and homework,
// what to assign each class next, and the shapes the screens draw.
import { visibleClasses, type ClassRecord, type SchoolContext } from "@/lib/school/access";
import { count } from "@/components/portal-kit/format";
import { SCHOOL_EXAM_LIMIT } from "@/lib/school/homework";
import { classMap, suggest, type Suggestion } from "@/lib/school/insights";
import { lessonFor } from "@/lib/school/teach";
import { dueWords, plainTitle } from "@/lib/school/piece";
import {
  loadClasses,
  seatCounts,
  type ClassAssignment,
  type ClassView,
  type SchoolRead,
} from "@/lib/school/roster";
import { DOMAINS72, target72 } from "@/lib/school/skills72";
import { loadMembers, toPickFrom } from "@/lib/school/teachers";
import type { PastPractice } from "@/lib/school/practice";
import { PLAN_ENTITLEMENTS } from "@/lib/plans/catalog";
import { centralDay } from "@/lib/student/homework-model";
import { skill72 } from "@/lib/skills/ids72";
import { timeIsOver } from "@/lib/school/terms";
import type { AssignKit, DomainList } from "./assignKit";
import { short, today as dayToday } from "./dates";
import type { PieceView } from "./Pieces";

export async function loadMine(ctx: SchoolContext, now = new Date()): Promise<SchoolRead> {
  return loadClasses(ctx.school.id, await visibleClasses(ctx), now);
}

/** The people a class can go to, for an admin; null for a teacher, whose new class is their own. */
export const teachersFor = async (ctx: SchoolContext) =>
  ctx.role === "admin" ? toPickFrom(await loadMembers(ctx.school.id)) : null;

/** The names of classes in one list, by their id. Two of one name are told apart: by who teaches them, or else by
 *  how many students they have. */
export function namedApart(
  classes: readonly (Pick<ClassRecord, "id" | "name" | "teacherName"> & { students: number })[]
): Map<string, string> {
  return new Map(
    classes.map((c) => {
      const same = classes.filter((x) => x.name === c.name);
      const byTeacher = new Set(same.map((x) => x.teacherName)).size === same.length;
      const apart = byTeacher
        ? (c.teacherName ?? "no teacher")
        : `${count(c.students)} ${c.students === 1 ? "student" : "students"}`;
      return [c.id, same.length > 1 ? `${c.name}, ${apart}` : c.name];
    })
  );
}

/** The classes a student can be moved to. */
export async function placesToMove(
  ctx: SchoolContext,
  classes: readonly ClassRecord[]
): Promise<{ id: string; name: string }[]> {
  const twins = new Set(classes.map((c) => c.name)).size < classes.length;
  const sizes = twins ? await seatCounts(ctx.school.id) : null;
  const names = namedApart(classes.map((c) => ({ ...c, students: sizes?.get(c.id) ?? 0 })));
  return classes.map(({ id }) => ({ id, name: names.get(id)! }));
}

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
    { skillId, name, domain, right: 0, total: 0, below: 0, begun: 0, miss },
    ...after.filter((x) => x.skillId !== skillId),
  ].slice(0, most);
}

/** Why a skill is suggested, in a few words. */
export function why(sg: Suggestion, students: number): string {
  if (sg.miss) return `${sg.miss} of ${students} students get most of these wrong`;
  if (sg.total > 0) return `${sg.right} of ${sg.total} right lately`;
  // too early to say who knows it, as the class's Skills has it (glance.ts)
  if (sg.begun * 2 < students) return `${sg.begun} of ${students} have tried it`;
  return `${sg.below} of ${students} still learning it`;
}

export const DOMAIN_LIST: DomainList[] = DOMAINS72.map((d) => ({
  id: d.id,
  label: d.label,
  math: d.section === "Math",
  skills: d.skills,
}));

/** Whether the school's time has ended: its codes let nobody in, and its students are on the Free plan. */
export const isOver = (ctx: SchoolContext, now: Date): boolean =>
  timeIsOver(ctx.school.until, dayToday(now));

/** What the plan their students are on says about a full-length test, when it does not open them all. */
const examNote = (over: boolean): string | null =>
  over && PLAN_ENTITLEMENTS.free.fullLengthTestLimit === 0
    ? "Students on the Free plan cannot open it"
    : SCHOOL_EXAM_LIMIT === null
      ? null
      : `Each seat includes ${SCHOOL_EXAM_LIMIT}`;

/** Everything the Assign sheet needs: the classes, their students' levels, and what to suggest. */
export function assignKit(read: SchoolRead, now: Date, until: string): AssignKit {
  const over = timeIsOver(until, dayToday(now));
  return {
    today: dayToday(now),
    domains: DOMAIN_LIST,
    examNote: examNote(over),
    lastDay: until.slice(0, 10),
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
