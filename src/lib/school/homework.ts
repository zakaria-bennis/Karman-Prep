import "server-only";
/*
 * School homework: the small, documented interface between the school portal and the
 * student's Homework tab (overnight, 2026-11-08).
 *
 * A teacher assigns work to a class once (school_assignments). Every student seated in that
 * class sees it in their Homework through `listSchoolHomeworkForStudent`; there is no copy per
 * student, so a removed student stops seeing it at once and a student who joins later gets the
 * open work too. The item shape matches the tutor-affiliate session's HomeworkItem (kind,
 * targetId, title, dueOn, status), so the Homework tab can list both side by side.
 *
 * Skill practice is one of the 72 skills the student portal uses (2026-11-29; src/lib/school/
 * skills72.ts): it opens that skill's page in the Library and is done when the student finished a
 * skill set on it after it was assigned. Older rows hold a sub-skill id and read as the one of the
 * 72 the bridge files it under, so they keep working before and after their migration.
 *
 * A Domain quiz is done when the student finished that Domain's quiz. A full-length test is "the
 * next full-length exam": exams open in order and each is sat once, so it is done when the student
 * finished an exam after it was assigned, counting only exams their plan opened (a school seat is
 * Practice: PLAN_ENTITLEMENTS' full-length limit, none while it is null).
 */
import { SKILL_DOMAINS } from "@/data/curriculum/skill-catalog";
import { SCHOOL_PLAN } from "@/lib/marketing/offer";
import { PLAN_ENTITLEMENTS } from "@/lib/plans/catalog";
import { skill72 } from "@/lib/skills/ids72";
import { domainQuiz, practiceSet } from "@/lib/student/quiz-routes";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { readAll } from "@/lib/db/read-all";
import { skill72Href, skills72Of, target72 } from "./skills72";

export const SCHOOL_HOMEWORK_KINDS = ["skill_practice", "domain_quiz", "full_length_test"] as const;
export type SchoolHomeworkKind = (typeof SCHOOL_HOMEWORK_KINDS)[number];

/** Full-length exams a school seat's plan opens; null for no limit. Read from the plan catalog, so
 *  a new limit on their plan reaches school homework with no change here. */
export const SCHOOL_EXAM_LIMIT: number | null =
  PLAN_ENTITLEMENTS[SCHOOL_PLAN.studentPlan].fullLengthTestLimit;

export interface SchoolHomeworkItem {
  id: string;
  classId: string;
  className: string;
  kind: SchoolHomeworkKind;
  /** One of the 72 skills (an old sub-skill id on rows not yet migrated), a SAT Domain id, or null
   *  for a full-length test. */
  targetId: string | null;
  title: string;
  /** YYYY-MM-DD */
  dueOn: string;
  status: "assigned" | "completed";
  completedAt: string | null;
  /** Where the student starts the work. */
  href: string;
}

/** The title for a new assignment's target, or null when the target does not fit the kind. */
export function homeworkTitle(kind: SchoolHomeworkKind, targetId: string | null): string | null {
  if (kind === "full_length_test") return targetId === null ? "Full-length practice test" : null;
  if (kind === "skill_practice") {
    const skill = targetId ? skill72(targetId) : undefined;
    return skill ? `Practice: ${skill.name}` : null;
  }
  const domain = SKILL_DOMAINS.find((d) => d.id === targetId);
  return domain ? `Domain quiz: ${domain.label}` : null;
}

/** A practice set opens the skill's page in the Library, a Domain quiz its quiz, a full-length
 *  test the tests page. */
export function homeworkHref(kind: SchoolHomeworkKind, targetId: string | null): string {
  if (kind === "skill_practice" && targetId) {
    const id = target72(targetId);
    return id ? skill72Href(id) : practiceSet(targetId).path;
  }
  if (kind === "domain_quiz" && targetId) return domainQuiz(targetId).path;
  return "/learn/tests";
}

export interface AssignmentRow {
  id: string;
  class_id: string;
  kind: SchoolHomeworkKind;
  target_id: string | null;
  title: string;
  due_on: string;
  created_at: string;
  /** The students it is for (users.id); null for the whole class. */
  student_user_ids?: string[] | null;
}

/** Every column an assignment is read with. */
export const ASSIGNMENT_COLUMNS =
  "id, class_id, kind, target_id, title, due_on, created_at, student_user_ids";

/** Whether an assignment is this student's: the whole class's, or one sent to them. */
export const isFor = (a: Pick<AssignmentRow, "student_user_ids">, userId: string): boolean =>
  !a.student_user_ids || a.student_user_ids.includes(userId);

export interface FinishedPractice {
  /** The skill (a skill set's scope, one of the 72 or an old sub-skill) or the Domain (Domain quiz)
   *  that was finished; "" for a full-length exam. */
  skill_id: string;
  completed_at: string | null;
  /** Which homework kind it completes; a practice set when absent. */
  kind?: SchoolHomeworkKind;
}

/**
 * Finished full-length exams, as finished work that completes a full-length test assignment. Only
 * the first `limit` exams the student started count (the ones the plan opened); an exam opened past
 * the limit, by the admin test switch, does not.
 */
export function finishedExams(
  rows: readonly { started_at?: string | null; completed_at: string | null }[],
  limit: number | null = SCHOOL_EXAM_LIMIT
): FinishedPractice[] {
  const inOrder = [...rows].sort((a, b) =>
    (a.started_at ?? a.completed_at ?? "").localeCompare(b.started_at ?? b.completed_at ?? "")
  );
  return inOrder
    .slice(0, limit ?? inOrder.length)
    .map((r) => ({ skill_id: "", completed_at: r.completed_at, kind: "full_length_test" }));
}

/** Finished quiz runs: the portal's skill sets and the Domain quizzes. */
export const finishedRuns = (
  rows: readonly { kind: string; scope: string | null; completed_at: string | null }[]
): FinishedPractice[] =>
  rows.map((r) => ({
    skill_id: r.scope ?? "",
    completed_at: r.completed_at,
    kind: r.kind === "domain-quiz" ? ("domain_quiz" as const) : ("skill_practice" as const),
  }));

/** Whether finished work is the work an assignment asks for (kind and target; not the time). */
export function matches(
  a: Pick<AssignmentRow, "kind" | "target_id">,
  p: FinishedPractice
): boolean {
  if ((p.kind ?? "skill_practice") !== a.kind) return false;
  if (a.kind === "full_length_test") return true;
  if (a.kind === "domain_quiz") return p.skill_id === a.target_id;
  const want = a.target_id ? target72(a.target_id) : null;
  return want !== null && skills72Of(p.skill_id).includes(want);
}

/** When a student finished the assignment, or null while it is open. Pure. */
export function completionFor(
  a: AssignmentRow,
  finished: readonly FinishedPractice[]
): string | null {
  const done = finished
    .filter((p) => matches(a, p) && p.completed_at && p.completed_at >= a.created_at)
    .map((p) => p.completed_at as string)
    .sort();
  return done[0] ?? null;
}

type Admin = UntypedAdmin;

type SeatClass = { id: string; name: string; archived_at: string | null };
/** A seat a student holds, with its class. */
export type SeatRow = { class_id: string; class: SeatClass | SeatClass[] | null };
export const SEAT_COLUMNS =
  "class_id, class:school_classes!school_seats_class_id_fkey(id, name, archived_at)";

async function seatsOf(userId: string, supabase: Admin): Promise<SeatRow[]> {
  const { data, error } = await supabase
    .from("school_seats")
    .select(SEAT_COLUMNS)
    .eq("student_user_id", userId)
    .is("removed_at", null);
  if (error) throw error;
  return (data ?? []) as unknown as SeatRow[];
}

/** Open and finished school work for one student, soonest due first. */
export async function listSchoolHomeworkForStudent(
  student: { userId: string; clerkId: string },
  supabase: Admin = untypedAdmin(),
  /** The student's live seats, where the caller has read them. */
  seats?: readonly SeatRow[]
): Promise<SchoolHomeworkItem[]> {
  const classes = new Map<string, string>();
  for (const s of seats ?? (await seatsOf(student.userId, supabase))) {
    const c = Array.isArray(s.class) ? s.class[0] : s.class;
    if (c && !c.archived_at) classes.set(c.id, c.name);
  }
  if (!classes.size) return [];
  // the finished work pages past Supabase's 1,000-row stop (readAll): a student with more finished
  // runs than that once had homework that never showed done (data audit, 2026-12-04)
  const [{ data: rows, error }, finished, runs, exams] = await Promise.all([
    supabase
      .from("school_assignments")
      .select(ASSIGNMENT_COLUMNS)
      .in("class_id", [...classes.keys()])
      .is("cancelled_at", null),
    readAll<FinishedPractice>((from, to) =>
      supabase
        .from("catalog_practice_sessions")
        .select("skill_id, completed_at")
        .eq("student_id", student.clerkId)
        .not("completed_at", "is", null)
        .order("id", { ascending: true })
        .range(from, to)
    ),
    // The quiz flows' adaptive practice sets and Domain quizzes.
    readAll<{ kind: string; scope: string | null; completed_at: string }>((from, to) =>
      supabase
        .from("quiz_runs")
        .select("kind, scope, completed_at")
        .eq("student_id", student.clerkId)
        .in("kind", ["practice-set", "domain-quiz"])
        .not("completed_at", "is", null)
        .order("id", { ascending: true })
        .range(from, to)
    ),
    readAll<{ started_at: string; completed_at: string }>((from, to) =>
      supabase
        .from("exam_sittings")
        .select("started_at, completed_at")
        .eq("student_id", student.clerkId)
        .not("completed_at", "is", null)
        .order("id", { ascending: true })
        .range(from, to)
    ),
  ]);
  if (error) throw error;
  const done: FinishedPractice[] = [...finished, ...finishedRuns(runs), ...finishedExams(exams)];
  return ((rows ?? []) as AssignmentRow[])
    .filter((a) => isFor(a, student.userId))
    .map((a) => {
      const completedAt = completionFor(a, done);
      return {
        id: a.id,
        classId: a.class_id,
        className: classes.get(a.class_id) ?? "",
        kind: a.kind,
        targetId: a.target_id,
        title: a.title,
        dueOn: a.due_on,
        status: completedAt ? ("completed" as const) : ("assigned" as const),
        completedAt,
        href: homeworkHref(a.kind, a.target_id),
      };
    })
    .sort((x, y) => x.dueOn.localeCompare(y.dueOn));
}
