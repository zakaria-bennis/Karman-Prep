import "server-only";
/*
 * What the Cohort's and Private's guarantee counts, read from the records themselves: the classes and the
 * tutor's marks, the sessions, the full-length exams and the assigned work. The student's page, the parent's,
 * the claim and the email all count from here, so they never disagree. The records stay when the plan ends, and
 * so do the counts: a claim comes after the SAT. Throws when anything cannot be read: a count that is only
 * half known is never shown as one.
 */
import { outcomesOf } from "@/lib/attendance/read";
import { shownStatus } from "@/lib/attendance/rules";
import { addDayKey } from "@/lib/dates/calendar-days";
import { centralDay } from "@/lib/dates/test-day";
import { CLASS_BOOKING } from "@/lib/plans/class-seat";
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { studentSets } from "@/lib/portal/review-sets";
import { reviewWorkOf, workOf } from "@/lib/portal/homework";
import {
  practiceDue,
  weeklyTestTimes,
  withClassAttendance,
  type PromiseInput,
  type PromisePlan,
} from "@/lib/parent/promise";
import type { UntypedAdmin } from "@/lib/school/db";
import { everTaughtRows, loadStudentHomework } from "@/lib/student/homework";
import { dayKey } from "@/lib/student/streak";
import { madeUp, workshopsJoined } from "./make-up";
import { classesSatIn, type Program } from "./seats";

export type GuaranteeCounts = Omit<PromiseInput, "baseline">;
type WeekCounts = Omit<GuaranteeCounts, "plan" | "held" | "due">;

const HOUR = 3_600_000;
/** Longer than any program: every review set of it is read, not only the newest. */
const SET_WEEKS = 30;

async function rows<T>(
  read: PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<T[]> {
  const { data, error } = await read;
  if (error) throw new Error(`guarantee counts: ${error.message}`);
  return (data ?? []) as T[];
}

interface Meeting {
  id: string;
  scheduled_start: string;
  scheduled_end: string | null;
  status: string | null;
}
const endOf = (m: Meeting) =>
  m.scheduled_end ? Date.parse(m.scheduled_end) : Date.parse(m.scheduled_start) + HOUR;
type Held = PromiseInput["held"][number];

/** The classes of the student's Cohort, each for the time they sat in it, and what the founder should know of their
 *  seats (seats.ts). */
async function classesOf(db: UntypedAdmin, userId: string, program?: Program | null) {
  type Sat = { sat_date: string | null };
  const rowsOf = await rows<{
    cohort_id: string;
    joined_at: string | null;
    left_at: string | null;
    cohorts: Sat | Sat[] | null;
  }>(
    db
      .from("cohort_members")
      .select("cohort_id, joined_at, left_at, cohorts(sat_date)")
      .eq("user_id", userId)
  );
  const seats = rowsOf
    .map((r) => ({
      cohortId: r.cohort_id,
      satDay: (Array.isArray(r.cohorts) ? r.cohorts[0] : r.cohorts)?.sat_date?.slice(0, 10) ?? null,
      joinedAt: r.joined_at,
      leftAt: r.left_at,
    }))
    .sort((a, b) => Date.parse(a.joinedAt ?? "") - Date.parse(b.joinedAt ?? ""));
  const satDay = program?.satDay ?? seats.at(-1)?.satDay ?? null;
  if (!seats.length) return { meetings: [], before: 0, firstAt: null, satDay, eye: [] };
  const [classes, marks, workshops] = await Promise.all([
    rows<Meeting & { cohort_id: string }>(
      db
        .from("sessions")
        .select("id, cohort_id, scheduled_start, scheduled_end, status")
        .in(
          "cohort_id",
          seats.map((s) => s.cohortId)
        )
        .order("scheduled_start")
    ),
    rows<{ session_id: string; present: boolean; marked_at: string | null }>(
      db
        .from("class_attendance")
        .select("session_id, present, marked_at")
        .eq("student_user_id", userId)
        .limit(500)
    ),
    workshopsJoined(db, [userId]),
  ]);
  const sat = classesSatIn(
    seats,
    classes,
    new Map(marks.map((x) => [x.session_id, x.marked_at])),
    program
  );
  const mine = withClassAttendance(
    sat.mine.map((c) => ({ ...c, status: c.status ?? "scheduled" })),
    marks
  );
  const made = madeUp(
    mine.filter((c) => c.status === "no_show").map((c) => c.scheduled_start),
    // one after the SAT makes up nothing: the program was over
    (workshops.get(userId) ?? []).filter((w) => !satDay || centralDay(new Date(w)) <= satDay)
  );
  const meetings = mine.map((c) => ({
    ...c,
    madeUp: c.status === "no_show" && made.has(c.scheduled_start),
  }));
  return { meetings, before: sat.before, firstAt: sat.firstAt, satDay, eye: sat.eye };
}

/** The student's own sessions, one to one. One their tutor never came to, or that Zoom's record leaves for the
 *  founder to decide, is left out, as the hours do (bookings/state.ts): it is not attended, not missed, and
 *  uses up nothing. */
async function sessionsOf(db: UntypedAdmin, userId: string, now: number) {
  const booked = (
    await rows<Meeting & { plan_tier: string | null }>(
      db
        .from("bookings")
        .select("id, scheduled_start, scheduled_end, status, plan_tier")
        .eq("student_id", userId)
        .order("scheduled_start")
    )
  ).filter((b) => b.plan_tier !== CLASS_BOOKING);
  const over = booked.filter((b) => endOf(b) < now).map((b) => b.id);
  const outcomes = await outcomesOf(db, over, true);
  return booked.filter((b) => {
    const status = shownStatus(b.status ?? "scheduled", outcomes.get(b.id));
    return status !== "not_held" && status !== "unclear";
  });
}

async function examsOf(db: UntypedAdmin, clerkId: string) {
  const [sittings, runs] = await Promise.all([
    rows<{ form: number; completed_at: string | null }>(
      db
        .from("exam_sittings")
        .select("form, completed_at")
        .eq("student_id", clerkId)
        .not("completed_at", "is", null)
        .limit(200)
    ),
    rows<{ kind: string; completed_at: string | null }>(
      db
        .from("quiz_runs")
        .select("kind, completed_at")
        .eq("student_id", clerkId)
        .eq("kind", "full-test")
        .not("completed_at", "is", null)
        .limit(200)
    ),
  ]);
  return weeklyTestTimes(sittings, runs);
}

/** The work a tutor assigned that has come due, and the review sets sent. */
async function practiceOf(student: { id: string; clerkId: string }, now: number) {
  const today = dayKey(now);
  const taught = everTaughtRows(student.clerkId);
  // heard below, by the read it is handed to; should that one fail first, this one has failed quietly
  taught.catch(() => undefined);
  const [work, sets] = await Promise.all([
    loadStudentHomework(
      { userId: student.id, clerkId: student.clerkId },
      { withResults: false, nowMs: now, taught }
    ),
    studentSets(student.clerkId, today, SET_WEEKS),
  ]);
  if (work.failed) throw new Error("guarantee counts: the assigned work was not read");
  return [
    ...work.items.flatMap((i) => workOf(i, today) ?? []),
    ...sets.map((s) => reviewWorkOf(s, today)),
  ].flatMap((w) => practiceDue([w]).map((d) => ({ ...d, day: addDayKey(today, w.from) })));
}

type Student = { id: string; clerkId: string };

/** The classes or sessions, and the exams: all the weekly test is counted from. */
async function taughtOf(
  db: UntypedAdmin,
  student: Student,
  plan: PromisePlan,
  now: number,
  program?: Program | null
) {
  const [taught, exams] = await Promise.all([
    plan === "cohort"
      ? classesOf(db, student.id, program)
      : sessionsOf(db, student.id, now).then((meetings) => ({
          meetings,
          before: 0,
          firstAt: null,
          satDay: null,
          eye: [],
        })),
    examsOf(db, student.clerkId),
  ]);
  const on: (Meeting & { madeUp?: boolean })[] = taught.meetings.filter(
    (m) => m.status !== "cancelled"
  );
  const hours = PRIVATE_PACKAGES.find((p) => p.id === plan)?.hours ?? null;
  const counts: WeekCounts = {
    now,
    // the program's weeks begin with its first class, also for a seat given later
    firstAt: (taught.before ? taught.firstAt : on[0]?.scheduled_start) ?? null,
    until: hours !== null && on.length >= hours ? (on.at(-1)?.scheduled_start ?? null) : null,
    exams,
    ...(taught.satDay ? { satDay: taught.satDay } : {}),
  };
  return { taught, on, counts };
}

/** What the weekly test alone is counted from, without the assigned work: Today reads this (exam-week.ts). */
export const weekCounts = async (...of: Parameters<typeof taughtOf>): Promise<WeekCounts> =>
  (await taughtOf(...of)).counts;

export async function guaranteeCounts(
  db: UntypedAdmin,
  student: Student,
  plan: PromisePlan,
  now: number,
  /** The purchase it is about, for a student who bought more than one. */
  program?: Program | null
): Promise<{
  counts: GuaranteeCounts;
  /** When their class first met, whether or not they had their seat by then. */
  classAt: string | null;
  /** Classes of the program held before they were given their seat: never excused, the founder weighs them. */
  before: number;
  eye: string[];
}> {
  const [{ taught, on, counts: week }, work] = await Promise.all([
    taughtOf(db, student, plan, now, program),
    practiceOf(student, now),
  ]);
  // work that came due before this was bought is an earlier program's
  const from = program ? centralDay(new Date(program.boughtAt)) : "";
  const after = program?.after ?? "";
  const held = on
    .filter((m) => endOf(m) < now)
    .map(
      (m): Held => ({
        startsAt: m.scheduled_start,
        status: m.status ?? "scheduled",
        ...(m.madeUp ? { madeUp: true } : {}),
      })
    );
  const counts: GuaranteeCounts = {
    plan,
    held,
    ...week,
    due: work.filter((d) => d.day >= from && d.day > after),
  };
  return { counts, classAt: taught.firstAt, before: taught.before, eye: taught.eye };
}
