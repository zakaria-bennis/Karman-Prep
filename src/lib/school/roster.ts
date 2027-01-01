import "server-only";
/*
 * Everything the school portal shows about its classes, read once per page: each class's seated
 * students with their levels on the skills (the levels they see in their own portal), their last
 * seven days, the skill they are stuck on, which homework they finished, their exams and
 * the last nudge; and each class's homework with how many finished. One read of practice serves every
 * class on the page, so a student in two classes is read once. No question reaches here: what a class
 * missed on its homework, question by question, is review.ts.
 */
import type { PracticeAnswer } from "@/lib/progress-glance/levels";
import { readAll, readAllOf } from "@/lib/db/read-all";
import { loadPracticeActivity, type PracticeActivity } from "@/lib/progress-glance/server";
import type { ExamResult } from "@/lib/exams/result";
import { predictionOf, scoredExams, type Prediction } from "@/lib/portal/predicted";
import { olderTests } from "@/lib/portal/exam-scores";
import { ownLevels, type OwnLevels } from "@/lib/skills/own-levels";
import { untypedAdmin } from "@/lib/school/db";
import type { ClassRecord } from "./access";
import {
  ASSIGNMENT_COLUMNS,
  completionFor,
  beforeTheyJoined,
  countsFor,
  isFor,
  finishedExams,
  finishedRuns,
  type AssignmentRow,
  type FinishedPractice,
  type Sat,
} from "./homework";
import { stuckOn, weekOf, type Stuck, type Week } from "./insights";
import { isNew } from "./teach";
import { levels72, percent72, type Domain72Levels } from "./skills72";

export interface ExamSitting {
  startedAt: string;
  completedAt: string | null;
}

export interface RosterStudent {
  seatId: string;
  userId: string;
  name: string;
  firstName: string;
  joinedAt: string;
  /** When they first came to the school: a move to another class, or out and back, does not make them new. */
  sinceAt: string;
  domains: Domain72Levels[];
  /** 0 to 100: the way to Platinum across all the skills. */
  percent: number;
  week: Week;
  stuck: Stuck | null;
  lastPracticedAt: string | null;
  /** When each of their assignments was finished, by assignment id (null while open). An assignment
   *  sent only to others is not in it. */
  done: Record<string, string | null>;
  exams: ExamSitting[];
  /** Every full-length exam with a score, the older tests too: what `score` is made from. */
  scored: { at: string; total: number }[];
  /** Their predicted score, by the rule of their own Progress page. */
  score: Prediction;
  nudgedAt: string | null;
}

export interface ClassAssignment extends AssignmentRow {
  /** How many of the students it is for finished it. */
  done: number;
  /** How many students it is for: the class, or the few it was sent to who are still in it. */
  of: number;
}

export interface ClassView {
  cls: ClassRecord;
  students: RosterStudent[];
  assignments: ClassAssignment[];
}

export interface SchoolRead {
  classes: ClassView[];
  /** Every answer of every student read, by user id: for the school page's sums. Server only. */
  answers: Map<string, PracticeAnswer[]>;
}

const DAY = 86_400_000;

type Run = { student_id: string; kind: string; scope: string | null; completed_at: string };
type Exam = {
  id: string;
  student_id: string;
  form: number;
  started_at: string;
  completed_at: string | null;
  result: ExamResult | null;
};

type UserRow = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
};

type OldSeat = Sat & { student_user_id: string; class_id: string };

type Saved72Row = { student_id: string; skill_id: string; level: number; at_risk: boolean };

type SavedLevel = { level: number; atRisk: boolean };

/** The saved Library skill levels, by student Clerk id, then by skill id. */
export function savedLevelsBy(rows: readonly Saved72Row[]): Map<string, Map<string, SavedLevel>> {
  const out = new Map<string, Map<string, SavedLevel>>();
  for (const r of rows) {
    const one = out.get(r.student_id) ?? new Map<string, SavedLevel>();
    one.set(r.skill_id, { level: r.level, atRisk: r.at_risk });
    out.set(r.student_id, one);
  }
  return out;
}

/** A student who has not given a name yet (they are asked for one as they join). */
export const NO_NAME = "New student";

/** Two students of one class with the same name are told apart by a number, the first to join first. */
export function toldApart<T extends { name: string; firstName: string }>(
  students: readonly T[]
): T[] {
  const count = new Map<string, number>();
  for (const s of students) count.set(s.name, (count.get(s.name) ?? 0) + 1);
  const seen = new Map<string, number>();
  return students.map((s) => {
    if (count.get(s.name) === 1) return s;
    const n = (seen.get(s.name) ?? 0) + 1;
    seen.set(s.name, n);
    const name = `${s.name} ${n}`;
    return { ...s, name, firstName: s.name === NO_NAME ? name : s.firstName };
  });
}

/** What a student's skill levels are read from, as their own portal reads them (portal/load.ts): their answers in the
 *  flows that move levels (hints counted), by the level rule, beside the levels the quiz flows saved.
 *  The roster once rebuilt them from every run, full tests included, by an older rule, so a student
 *  could read one level here and another in their Library (data audit review, 2026-12-04). */
export function ownLevelsOf(act: PracticeActivity | undefined, now: Date): OwnLevels {
  const answers = (act?.answers ?? [])
    .filter((a) => a.levels !== false)
    .map((a) => ({
      subSkillId: a.subSkillId ?? a.skillId,
      skill72: a.skill72,
      correct: a.correct,
      at: a.at,
      hint: a.hint,
    }));
  return ownLevels(answers, act?.stored ?? new Map(), now.getTime());
}
export async function loadClasses(
  schoolId: string,
  classes: readonly ClassRecord[],
  now: Date = new Date()
): Promise<SchoolRead> {
  if (!classes.length) return { classes: [], answers: new Map() };
  const supabase = untypedAdmin();
  const ids = classes.map((c) => c.id);
  const closedAt = classes[0].closedAt;
  type SeatRow = {
    id: string;
    class_id: string;
    joined_at: string;
    student: UserRow | UserRow[] | null;
  };
  const [seatRows, assignmentRows] = await Promise.all([
    readAllOf<SeatRow>(ids, (part, from, to, count) => {
      const seats = supabase
        .from("school_seats")
        .select(
          "id, class_id, joined_at, student:users!school_seats_student_user_id_fkey (id, clerk_id, first_name, last_name)",
          count
        )
        .eq("school_id", schoolId)
        .in("class_id", part);
      // a closed class is read as it closed: its students left at that very moment (close_school_class)
      return (closedAt ? seats.eq("removed_at", closedAt) : seats.is("removed_at", null))
        .order("joined_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to);
    }),
    readAllOf<AssignmentRow>(ids, (part, from, to, count) =>
      supabase
        .from("school_assignments")
        .select(ASSIGNMENT_COLUMNS, count)
        .in("class_id", part)
        .is("cancelled_at", null)
        // a practice done in class has pages of its own (practice.ts)
        .is("practice_started_at", null)
        .order("due_on", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    ),
  ]);
  const seats = seatRows.flatMap((s) => {
    const u = Array.isArray(s.student) ? s.student[0] : s.student;
    return u ? [{ seatId: s.id, classId: s.class_id, joinedAt: s.joined_at, user: u }] : [];
  });
  const people = new Map(seats.map((s) => [s.user.id, s.user]));
  const clerkIds = [...people.values()].map((u) => u.clerk_id);
  const userIds = [...people.keys()];
  const firstDue = new Map<string, AssignmentRow>();
  for (const a of assignmentRows) if (!firstDue.has(a.class_id)) firstDue.set(a.class_id, a);
  const fresh = [
    ...new Set(
      seats
        .filter((s) => {
          const due = firstDue.get(s.classId);
          return isNew(s.joinedAt, now) || (!!due && beforeTheyJoined(due, s.joinedAt));
        })
        .map((s) => s.user.id)
    ),
  ];
  // every read pages past Supabase's 1,000-row stop, and names a few dozen students at a time (readAllOf), so a big
  // school is neither cut short nor refused
  const [activity, finishedRows, runRows, examRows, olderRows, nudges, saved72, firstSeats] =
    await Promise.all([
      loadPracticeActivity(clerkIds, new Date(now.getTime() - 7 * DAY), supabase),
      clerkIds.length
        ? readAllOf<FinishedPractice & { student_id: string }>(clerkIds, (some, from, to, count) =>
            supabase
              .from("catalog_practice_sessions")
              .select("student_id, skill_id, completed_at", count)
              .in("student_id", some)
              .not("completed_at", "is", null)
              .order("id", { ascending: true })
              .range(from, to)
          )
        : [],
      clerkIds.length
        ? readAllOf<Run>(clerkIds, (some, from, to, count) =>
            supabase
              .from("quiz_runs")
              .select("student_id, kind, scope, completed_at", count)
              .in("student_id", some)
              .in("kind", ["practice-set", "domain-quiz"])
              .not("completed_at", "is", null)
              .order("id", { ascending: true })
              .range(from, to)
          )
        : [],
      clerkIds.length
        ? readAllOf<Exam>(clerkIds, (some, from, to, count) =>
            supabase
              .from("exam_sittings")
              .select("id, student_id, form, started_at, completed_at, result", count)
              .in("student_id", some)
              .order("id", { ascending: true })
              .range(from, to)
          )
        : [],
      // the older full tests count in the score as they do on Progress
      clerkIds.length ? olderTests(supabase, clerkIds) : [],
      userIds.length
        ? readAllOf<{ student_user_id: string; created_at: string }>(
            userIds,
            (some, from, to, count) =>
              supabase
                .from("school_nudges")
                .select("student_user_id, created_at", count)
                .eq("school_id", schoolId)
                .in("student_user_id", some)
                .gte("created_at", new Date(now.getTime() - 14 * DAY).toISOString())
                .order("id", { ascending: true })
                .range(from, to)
          ).catch(() => [])
        : [],
      // the skills' saved levels (student_skill72_levels), read first, as the student's portal does
      // (a row for each skill and student: the first page with the count, then the others side by side)
      clerkIds.length
        ? readAllOf<Saved72Row>(clerkIds, (some, from, to, count) =>
            supabase
              .from("student_skill72_levels")
              .select("student_id, skill_id, level, at_risk", count)
              .in("student_id", some)
              .order("student_id", { ascending: true })
              .order("skill_id", { ascending: true })
              .range(from, to)
          ).catch(() => [])
        : [],
      // a seat is a row of its own each time: for those whose seat is new, or newer than some of the class's
      // homework, the ones they had before
      readAllOf<OldSeat>(fresh, (some, from, to, count) =>
        supabase
          .from("school_seats")
          .select("student_user_id, class_id, joined_at, removed_at", count)
          .eq("school_id", schoolId)
          .in("student_user_id", some)
          .order("id", { ascending: true })
          .range(from, to)
      ),
    ]);
  const firstOf = new Map<string, string>();
  for (const x of firstSeats)
    if (x.joined_at < (firstOf.get(x.student_user_id) ?? "\uffff"))
      firstOf.set(x.student_user_id, x.joined_at);
  const satIn = Map.groupBy(firstSeats, (x) => `${x.class_id} ${x.student_user_id}`);
  const savedBy = savedLevelsBy(saved72);
  // the nudges table is new (20261130100000): read without it until it is applied (the catch above)

  const finishedBy = new Map<string, FinishedPractice[]>();
  const push = (id: string, rows: FinishedPractice[]) =>
    finishedBy.set(id, [...(finishedBy.get(id) ?? []), ...rows]);
  for (const f of finishedRows) push(f.student_id, [f]);
  for (const r of runRows) push(r.student_id, finishedRuns([r]));
  const examsBy = new Map<string, ExamSitting[]>();
  for (const e of examRows)
    examsBy.set(e.student_id, [
      ...(examsBy.get(e.student_id) ?? []),
      { startedAt: e.started_at, completedAt: e.completed_at },
    ]);
  for (const [id, list] of examsBy)
    push(
      id,
      finishedExams(
        list
          .filter((x) => x.completedAt)
          .map((x) => ({ started_at: x.startedAt, completed_at: x.completedAt }))
      )
    );
  const nudgedBy = new Map<string, string>();
  for (const n of nudges)
    if ((nudgedBy.get(n.student_user_id) ?? "") < n.created_at)
      nudgedBy.set(n.student_user_id, n.created_at);

  // levels and the week are the student's, whichever class they are seen in
  const answers = new Map<string, PracticeAnswer[]>();
  const base = new Map<
    string,
    Omit<RosterStudent, "seatId" | "joinedAt" | "sinceAt" | "done"> & { clerkId: string }
  >();
  for (const u of people.values()) {
    const act = activity.get(u.clerk_id);
    answers.set(u.id, act?.answers ?? []);
    const domains = levels72(ownLevelsOf(act, now), savedBy.get(u.clerk_id));
    const scored = scoredExams(
      {
        runs: olderRows.filter((r) => r.student_id === u.clerk_id),
        sittings: examRows.flatMap((x) =>
          x.student_id === u.clerk_id && x.completed_at
            ? [{ ...x, completed_at: x.completed_at }]
            : []
        ),
      },
      undefined,
      "school"
    )
      .map(({ at, total }) => ({ at, total }))
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    // never the email: these names stand on a projector
    const name = [u.first_name, u.last_name].filter(Boolean).join(" ").trim() || NO_NAME;
    base.set(u.id, {
      userId: u.id,
      clerkId: u.clerk_id,
      name,
      firstName: u.first_name || (name === NO_NAME ? name : name.split(" ")[0]),
      domains,
      percent: percent72(domains),
      week: weekOf(act?.answers ?? [], now),
      stuck: stuckOn(act?.answers ?? [], now),
      // an answer counts as practice at once, as it does in the week, whether or not its set was finished
      lastPracticedAt:
        [act?.lastPracticedAt ?? "", ...(act?.answers ?? []).map((a) => a.at)].reduce((a, b) =>
          Date.parse(b) > (Date.parse(a) || 0) ? b : a
        ) || null,
      exams: (examsBy.get(u.clerk_id) ?? []).sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
      scored,
      score: predictionOf(scored, now.getTime()),
      nudgedAt: nudgedBy.get(u.id) ?? null,
    });
  }

  const views = classes.map((cls) => {
    const mine = assignmentRows.filter((a) => a.class_id === cls.id);
    const students: RosterStudent[] = seats
      .filter((s) => s.classId === cls.id)
      .map((s) => {
        const { clerkId, ...b } = base.get(s.user.id)!;
        const finished = finishedBy.get(clerkId) ?? [];
        const sat = [{ joined_at: s.joinedAt }, ...(satIn.get(`${cls.id} ${s.user.id}`) ?? [])];
        const done = Object.fromEntries(
          mine
            .filter((a) => isFor(a, s.user.id))
            .map((a) => [a, completionFor(a, finished)] as const)
            .filter(([a, at]) => countsFor(a, sat, at))
            .map(([a, at]) => [a.id, at])
        );
        return {
          ...b,
          seatId: s.seatId,
          joinedAt: s.joinedAt,
          sinceAt: firstOf.get(s.user.id) ?? s.joinedAt,
          done,
        };
      });
    const assignments = mine
      .map((a) => ({
        ...a,
        done: students.filter((s) => s.done[a.id]).length,
        of: students.filter((s) => a.id in s.done).length,
      }))
      // work sent to a few who have all left the class is nobody's now
      .filter((a) => !a.student_user_ids || a.of > 0);
    // told apart as they joined, then in name order, as every list and board shows them
    const byName = toldApart(students).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    );
    return { cls, students: byName, assignments };
  });
  return { classes: views, answers };
}

/** Active seats per class, for the class list. */
export async function seatCounts(schoolId: string): Promise<Map<string, number>> {
  const rows = await readAll<{ class_id: string }>((from, to) =>
    untypedAdmin()
      .from("school_seats")
      .select("class_id")
      .eq("school_id", schoolId)
      .is("removed_at", null)
      .order("id", { ascending: true })
      .range(from, to)
  );
  const out = new Map<string, number>();
  for (const r of rows) out.set(r.class_id, (out.get(r.class_id) ?? 0) + 1);
  return out;
}

/**
 * Distinct seated students across the school, for Billing. Reads every seat, past Supabase's 1,000-row stop.
 */
export async function schoolStudentCount(schoolId: string): Promise<number> {
  const rows = await readAll<{ student_user_id: string }>((from, to) =>
    untypedAdmin()
      .from("school_seats")
      .select("student_user_id")
      .eq("school_id", schoolId)
      .is("removed_at", null)
      .order("id", { ascending: true })
      .range(from, to)
  );
  return new Set(rows.map((r) => r.student_user_id)).size;
}
