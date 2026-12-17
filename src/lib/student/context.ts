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
import { readAccount } from "@/lib/auth/account-read";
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

/** The student's account id and plan: known before the rest of the context (teachers, open
 *  homework), so a page's reads that need only these can start then. */
export interface StudentAccount {
  userId: string;
  plan: StudentPlan;
}

/** Untyped: the generated types predate the catalog practice tables. */
type Db = SupabaseClient;

/** Days with practice: daily questions answered, practice sessions and quiz runs started or
 *  finished, and every answer in a session or run still open (one resumed on a later day counts
 *  that day). Every row, a page at a time (one read stops at 1,000 rows). This once read every point
 *  award, one a right answer, which a busy student passes 1,000 of within months, so it cost a read
 *  per 1,000 on every page (data audit review, 2026-12-04). Point awards come only from the daily
 *  question, skill practice and quizzes outside the portal, all read here, and the retired lesson
 *  quizzes, which only the admin question preview still opens. A read that fails counts as no rows,
 *  as before: the streak is a nudge, not a record. */
export async function practiceDaysFor(db: Db, clerkId: string): Promise<string[]> {
  const since = new Date(Date.now() - 400 * 86_400_000).toISOString();
  const all = <T>(
    page: (
      from: number,
      to: number
    ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
  ) => readAll<T>(page).catch(() => [] as T[]);
  type Span = { id: string; started_at: string; completed_at: string | null };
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
    all<Span>((from, to) =>
      db
        .from("catalog_practice_sessions")
        .select("id, started_at, completed_at")
        .eq("student_id", clerkId)
        .gte("started_at", since)
        .order("id")
        .range(from, to)
    ),
    // The quiz flows' runs (Daily 10, sets, quizzes, tests), started or finished in the window
    all<Span>((from, to) =>
      db
        .from("quiz_runs")
        .select("id, started_at, completed_at")
        .eq("student_id", clerkId)
        .or(`started_at.gte.${since},completed_at.gte.${since}`)
        .order("id")
        .range(from, to)
    ),
  ]);
  // the answers of what is still open, a hundred ids a read: open ones are few
  const answeredIn = (table: string, column: string, open: Span[]) => {
    const ids = open.filter((r) => !r.completed_at).map((r) => r.id);
    const parts: string[][] = [];
    for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
    return Promise.all(
      parts.map((part) =>
        all<{ answered_at: string | null }>((from, to) =>
          db
            .from(table)
            .select("answered_at")
            .in(column, part)
            .gte("answered_at", since)
            .order("id")
            .range(from, to)
        )
      )
    ).then((lists) => lists.flat());
  };
  const open = await Promise.all([
    answeredIn("catalog_practice_responses", "session_id", sessions),
    answeredIn("quiz_run_responses", "run_id", runs),
  ]);
  const days = new Set<string>();
  for (const r of answers) days.add(dayKey(r.answered_at));
  for (const r of [...sessions, ...runs]) {
    if (r.started_at >= since) days.add(dayKey(r.started_at));
    if (r.completed_at) days.add(dayKey(r.completed_at));
  }
  for (const r of open.flat()) if (r.answered_at) days.add(dayKey(r.answered_at));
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

/** The plan the student holds: the resolved one, or Free when there is none or it could not be read. */
const planOf = (resolved: Awaited<ReturnType<typeof getPlan>> | null): StudentPlan =>
  resolved ? studentPlan(resolved.planId, resolved.entitlements) : studentPlan("free");

export async function loadStudentContext(
  /** Called with the student's Clerk id the moment it is known, before their account is read: the
   *  portal starts its own reads there (speed pass, 2026-12-03). `isImpersonating`: an admin is
   *  viewing as the student, so nothing may be written for them. */
  onKnown?: (clerkId: string, isImpersonating: boolean) => void,
  /** Called with the account id and plan the moment both are in, before the student's teachers and
   *  open homework are counted (portal load, 2026-12-04: the page's own account reads waited for
   *  those). Never called for a student sent to onboarding. */
  onAccount?: (account: StudentAccount) => void
): Promise<StudentContext> {
  const who = await signedInStudent();
  if (!who) redirect("/auth/sign-in");
  const { clerkId, isImpersonating } = who;
  onKnown?.(clerkId, isImpersonating);
  const ctx = await studentContextFor(clerkId, isImpersonating, onAccount);
  if (!ctx) redirect("/onboarding");
  return ctx;
}

/** The same context for any student by Clerk id, for a page that has already checked the viewer may
 *  see them (their tutor, their parent). Null when there is no such account yet. */
export async function studentContextFor(
  clerkId: string,
  isImpersonating = false,
  onAccount?: (account: StudentAccount) => void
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
    (await readAccount<Record<string, unknown>>(() =>
      db.from("users").select("*").eq("clerk_id", clerkId).maybeSingle()
    ));
  if (!row || typeof row.id !== "string") return null;

  const userId = row.id as string;
  if (onAccount)
    planRead
      .then((resolved) => onAccount({ userId, plan: planOf(resolved) }))
      .catch(() => undefined);
  const [resolved, days, teachers, homeworkOpen] = await Promise.all([
    planRead,
    daysRead,
    teachersFor(db, userId),
    countOpenHomework({ userId, clerkId }),
  ]);
  const plan = planOf(resolved);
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
