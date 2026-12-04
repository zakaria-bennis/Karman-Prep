/*
 * Who the signed-in student is, for every page of the student portal: their account, plan,
 * test and date, streak and open homework. One place, so each page stays small.
 *
 * Plan: no live subscription means the Free plan, which gets the portal with honest locks
 * (founder ladder, 2026-11-08). Admins previewing a student see that student's portal.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { accountRow, signedInStudent } from "./account";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import { countOpenHomework } from "./homework";
import { getPlan } from "@/lib/plans";
import { isTesterPlan } from "@/lib/plans/tester";
import { showsCalendar, studentPlan, type StudentPlan } from "./plan-gate";
import { dayKey, streaks } from "./streak";

export type TestType = "sat" | "psat";

export interface StudentContext {
  clerkId: string;
  isImpersonating: boolean;
  /** users.id (uuid). */
  userId: string;
  firstName: string | null;
  /** The account's last name, for the portal's full name. */
  lastName?: string | null;
  /** When the student's class placement failed (users.placement_failure_at), if it did. */
  placementFailureAt?: string | null;
  email: string | null;
  /** ISO date of the student's SAT or PSAT, if set. */
  testDate: string | null;
  testType: TestType | null;
  plan: StudentPlan;
  /** The plan is the testing switch's choice (staff reviewing a plan), not one paid or granted. */
  planFromTester?: boolean;
  streak: { current: number; longest: number };
  /** Days the student practiced (YYYY-MM-DD, Central time), for Progress. */
  practiceDays: string[];
  /** Open tutor homework, for the tab badge. */
  homeworkOpen: number;
  /** A tutor, cohort or school teacher can assign this student work. */
  hasTutor: boolean;
  /** Seated in a school class (a teacher can set work), so the Practice menu has Homework. */
  inSchool: boolean;
  /** In a cohort, so Messages has a group chat to open. */
  hasChat: boolean;
  showCalendar: boolean;
}

/** Untyped: the generated types predate the catalog practice tables. */
type Db = SupabaseClient;

/** Days with practice: daily questions answered, and practice sessions and quiz runs started or
 *  finished. Every row, a page at a time (one read stops at 1,000 rows). This once read every point
 *  award, one a right answer, which a busy student passes 1,000 of within months, so it cost a read
 *  per 1,000 on every page (data audit review, 2026-12-04). Point awards come only from the daily
 *  question (its days are read here, at most two rows a day), skill practice (its sessions are read
 *  here), quizzes outside the portal (their runs are read here) and the retired lesson quizzes. A
 *  read that fails counts as no rows, as before: the streak is a nudge, not a record. */
async function practiceDaysFor(db: Db, clerkId: string): Promise<string[]> {
  const since = new Date(Date.now() - 400 * 86_400_000).toISOString();
  const all = <T>(
    page: (
      from: number,
      to: number
    ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
  ) => readAll<T>(page).catch(() => [] as T[]);
  const [answers, sessions, runs] = await Promise.all([
    all<{ answered_at: string }>((from, to) =>
      db
        .from("daily_challenge_answers")
        .select("answered_at")
        .eq("student_id", clerkId)
        .gte("answered_at", since)
        .order("day")
        .order("subject")
        .range(from, to)
    ),
    all<{ started_at: string; completed_at: string | null }>((from, to) =>
      db
        .from("catalog_practice_sessions")
        .select("started_at, completed_at")
        .eq("student_id", clerkId)
        .gte("started_at", since)
        .order("id")
        .range(from, to)
    ),
    // The quiz flows' runs (Daily 10, sets, quizzes, tests); absent before that merge.
    all<{ completed_at: string }>((from, to) =>
      db
        .from("quiz_runs")
        .select("completed_at")
        .eq("student_id", clerkId)
        .not("completed_at", "is", null)
        .gte("completed_at", since)
        .order("id")
        .range(from, to)
    ),
  ]);
  const days = new Set<string>();
  for (const r of answers) days.add(dayKey(r.answered_at));
  for (const r of sessions) {
    days.add(dayKey(r.started_at));
    if (r.completed_at) days.add(dayKey(r.completed_at));
  }
  for (const r of runs) days.add(dayKey(r.completed_at));
  return [...days].sort();
}

async function teachersFor(
  db: Db,
  userId: string
): Promise<{ cohort: boolean; tutor: boolean; school: boolean }> {
  const [cohort, tutor, school] = await Promise.all([
    db
      .from("cohort_members")
      .select("user_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("left_at", null),
    db
      .from("tutor_assignments")
      .select("student_user_id", { count: "exact", head: true })
      .eq("student_user_id", userId)
      .is("ended_at", null),
    db
      .from("school_seats")
      .select("student_user_id", { count: "exact", head: true })
      .eq("student_user_id", userId)
      .is("removed_at", null),
  ]);
  return {
    cohort: (cohort.count ?? 0) > 0,
    tutor: (tutor.count ?? 0) > 0,
    school: (school.count ?? 0) > 0,
  };
}

export async function loadStudentContext(
  /** Called with the student's Clerk id the moment it is known, before their account is read: the
   *  portal starts its own reads there (speed pass, 2026-12-03). */
  onKnown?: (clerkId: string) => void
): Promise<StudentContext> {
  const who = await signedInStudent();
  if (!who) redirect("/auth/sign-in");
  const { clerkId, isImpersonating } = who;
  onKnown?.(clerkId);
  const ctx = await studentContextFor(clerkId, isImpersonating);
  if (!ctx) redirect("/onboarding");
  return ctx;
}

/** The same context for any student by Clerk id, for a page that has already checked the viewer may
 *  see them (their tutor, their parent). Null when there is no such account yet. */
export async function studentContextFor(
  clerkId: string,
  isImpersonating = false
): Promise<StudentContext | null> {
  const db = createAdminClient() as unknown as Db;

  // Everything that needs only the Clerk id starts at once; what needs the account's own id starts the
  // moment the account row is in (speed pass, 2026-12-03: these were three waits in a row).
  // The most generous of the student's own subscription, purchases, school seat and tutor code.
  const planRead = getPlan(clerkId).catch((error: unknown) => {
    console.error("[student] plan lookup failed:", error instanceof Error ? error.message : error);
    return null;
  });
  const daysRead = practiceDaysFor(db, clerkId);
  // a failed read is handled where it is awaited; until then it must not count as unhandled
  daysRead.catch(() => undefined);
  const shared = await accountRow(clerkId);
  // a row the layout made a moment ago (a brand-new account) is not in the shared read yet
  const row =
    shared ??
    (((await db.from("users").select("*").eq("clerk_id", clerkId).maybeSingle()).data ??
      null) as Record<string, unknown> | null);
  if (!row || typeof row.id !== "string") return null;

  const userId = row.id as string;
  const [resolved, days, teachers, homeworkOpen] = await Promise.all([
    planRead,
    daysRead,
    teachersFor(db, userId),
    countOpenHomework({ userId, clerkId }),
  ]);
  const plan = resolved ? studentPlan(resolved.planId, resolved.entitlements) : studentPlan("free");
  const testType = row.test_type === "psat" || row.test_type === "sat" ? row.test_type : null;

  return {
    clerkId,
    isImpersonating,
    userId,
    firstName: typeof row.first_name === "string" ? row.first_name : null,
    lastName: typeof row.last_name === "string" ? row.last_name : null,
    placementFailureAt:
      typeof row.placement_failure_at === "string" ? row.placement_failure_at : null,
    email: typeof row.email === "string" ? row.email : null,
    testDate: typeof row.sat_test_date === "string" ? row.sat_test_date : null,
    testType,
    plan,
    planFromTester: resolved ? isTesterPlan(resolved) : false,
    streak: streaks(days, dayKey(Date.now())),
    practiceDays: days,
    homeworkOpen,
    hasTutor: teachers.cohort || teachers.tutor || teachers.school || homeworkOpen > 0,
    inSchool: teachers.school,
    hasChat: teachers.cohort,
    showCalendar: showsCalendar(plan),
  };
}
