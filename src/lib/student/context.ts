/*
 * Who the signed-in student is, for every page of the student portal: their account, plan,
 * test and date, and open homework. One place, so each page stays small.
 *
 * Plan: no live subscription means the Free plan, which gets the portal with honest locks
 * (founder ladder, 2026-11-08). Admins previewing a student see that student's portal.
 */
import "server-only";
import type { EndedPlan } from "@/lib/portal/plan-word";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { accountRow, signedInStudent } from "./account";
import { createAdminClient } from "@/lib/supabase/server";
import { ACCOUNT_RETRY_MS, readAccount } from "@/lib/auth/account-read";
import { lastSchoolDay } from "@/lib/school/ending";
import { whoGives } from "@/lib/school/offers";
import { proFromTutor } from "@/lib/plans/plan-data";
import { meetingsOf, termsOf, type ClassMeeting } from "@/lib/school/homework";
import { classTookOver } from "./class-work";
import { countOpenHomework, taughtRows } from "./homework";
import { getPlan } from "@/lib/plans";
import { refundedChatOf } from "@/lib/chat/refunded";
import { cohortRefunded, placedByHand } from "@/lib/plans/class-seat";
import { requestPlanSource } from "@/lib/plans/request-source";
import { isTesterPlan } from "@/lib/plans/tester";
import { portalPlanOf } from "@/lib/portal/plan";
import { showsCalendar, studentPlan, type StudentPlan } from "./plan-gate";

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
  /** A Cohort seat that has not opened yet, and when it does (getPlan). */
  cohortOpens?: { at: string | null; full?: true };
  /** The first class day of a Cohort seat that is open (YYYY-MM-DD), when it is known. */
  classStarts?: string;
  /** The account has had a subscription before (getPlan): no free trial is offered to it. */
  hadPlan?: true;
  /** Their own Pro is off until its failed payment is paid (getPlan). */
  proOverdue?: true;
  /** Their Pro comes from an outside tutor's code (getPlan), not a school's or their own. */
  proFromTutor?: true;
  /** On Free since a plan they paid for ended (getPlan). */
  ended?: EndedPlan;
  /** Open tutor homework, for the tab badge. */
  homeworkOpen: number;
  /** A tutor, cohort or school teacher can assign this student work. */
  hasTutor: boolean;
  /** On the Cohort: when its Pro opened, the day their study plan starts. */
  cohortOpened?: string;
  /** On the Cohort, until their class's homework takes over (class-work.ts); or in a school class; or on Free
   *  or Pro and taught only by the class of a Cohort seat that has not opened yet, or on a Pro plan of their own and an outside tutor's code: their own study plan goes on, with anything set for them beside it. */
  ownPlan?: boolean;
  /** Seated in a school class (a teacher can set work), so the menu has Homework. */
  inSchool: boolean;
  /** Their school classes that meet on Zoom. */
  meetings?: ClassMeeting[];
  /** On their school's Pro alone, with no renewal set: its last day (YYYY-MM-DD). */
  schoolEnds?: string;
  /** On a Karman tutor's roster, so the menu has Homework too. */
  onRoster?: boolean;
  /** On Free or Pro, on the code of an outside tutor whose plan is running: they teach the student now. */
  onCode?: boolean;
  /** In a cohort, so Messages has a group chat to open. */
  hasChat: boolean;
  /** On Free or Pro, in a class an admin placed them in with no Cohort purchase on record: the menu has the
   *  class's Homework and Chat (plans.ts, menuOf). It opens nothing their plan does not. */
  placedInClass?: boolean;
  /** Their Cohort was refunded: the chat with its tutor closed, or open again since an admin placed them in a
   *  class after it (chat/refunded.ts). */
  refundedChat?: "closed" | "open";
  showCalendar: boolean;
  /** Who teaches them, or what was set for them, could not be read: `hasTutor` and the rest above may be
   *  wrong, so nothing is decided or saved from their being false. */
  taughtUnread?: boolean;
}

/** The student's account id and plan: known before the rest of the context (teachers, open
 *  homework), so a page's reads that need only these can start then. */
export interface StudentAccount {
  userId: string;
  plan: StudentPlan;
}

/** Untyped: the generated types predate the catalog practice tables. */
type Db = SupabaseClient;

/** The plan the student holds: the resolved one, or Free when there is none or it could not be read. */
const planOf = (resolved: Awaited<ReturnType<typeof getPlan>> | null): StudentPlan =>
  resolved
    ? {
        ...studentPlan(resolved.planId, resolved.entitlements),
        ...(resolved.freeFrom ? { freeFrom: resolved.freeFrom } : {}),
      }
    : studentPlan("free");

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
  const readPlan = () => getPlan(clerkId, requestPlanSource());
  const planRead = readPlan()
    // once more after a moment, as the account is read: one dropped connection showed a paying student Free,
    // with their plan's work locked (a failed read is not kept: request-source.ts)
    .catch(() => new Promise((done) => setTimeout(done, ACCOUNT_RETRY_MS)).then(readPlan))
    .catch((error: unknown) => {
      console.error(
        "[student] plan lookup failed:",
        error instanceof Error ? error.message : error
      );
      return null;
    });
  const taughtRead = taughtRows(clerkId);
  taughtRead.catch(() => undefined);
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
  const [resolved, taught, homeworkOpen] = await Promise.all([
    planRead,
    taughtRead,
    countOpenHomework({ userId, clerkId }, taughtRead),
  ]);
  const inCohort = taught.cohorts.length > 0;
  const inSchool = whoGives({ seats: taught.seats, plan: resolved }, "student") === "school";
  const plan = planOf(resolved);
  const placedInClass =
    inCohort &&
    portalPlanOf(plan.id) === "practice" &&
    (await placedByHand(clerkId, requestPlanSource()).catch((error: unknown) => {
      console.error("[student] placement:", error instanceof Error ? error.message : error);
      return false;
    }));
  const refundedChat =
    !inCohort &&
    portalPlanOf(plan.id) === "practice" &&
    taught.tutors.length === 0 &&
    (await cohortRefunded(clerkId, requestPlanSource())
      .then((back) => (back ? refundedChatOf(userId) : null))
      .catch((error: unknown) => {
        console.error("[student] refund:", error instanceof Error ? error.message : error);
        return null;
      }));
  // the code's own seat counts only while the student is on it and its tutor's plan runs (plans/resolve.ts)
  const onCode =
    portalPlanOf(plan.id) === "practice" &&
    !!resolved?.sources?.some((s) => s.kind === "tutor-affiliate");
  // a school student has one too, beside the class's homework (founder, 2026-12-30); one in a Cohort or on a
  // Karman tutor's roster follows them
  // a Cohort student has one from the day their Pro opens until their class's homework takes over (class-work.ts)
  let classUnread = false;
  const beforeClass =
    plan.id === "cohort" &&
    !taught.failed &&
    !taught.tutors.length &&
    !(await classTookOver(
      createAdminClient() as unknown as SupabaseClient,
      taught,
      !!resolved?.sources?.some((s) => s.kind === "tutor-affiliate")
    ).catch((error: unknown) => {
      console.error("[student] class work:", error instanceof Error ? error.message : error);
      classUnread = true;
      return true;
    }));
  // the newest seat's, for a second cohort
  const cohortOpened = resolved?.sources
    ?.flatMap((s) => s.openedAt ?? [])
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  const classStarts = resolved?.sources
    ?.flatMap((s) => s.classStarts ?? [])
    .sort()
    .at(-1);
  const hasOwnPlan =
    !taught.failed &&
    !taught.tutors.length &&
    (beforeClass ||
      (inSchool
        ? (!inCohort || !!resolved?.cohortOpens) && portalPlanOf(plan.id) === "practice"
        : (resolved?.cohortOpens ? inCohort || onCode : onCode && !inCohort) &&
          (plan.id === "free" || plan.id === "pro")));
  // on the school's Pro and nothing else: the day it ends is theirs to know
  const schoolEnds =
    plan.id === "practice" && resolved?.sources.every((s) => s.kind === "school")
      ? lastSchoolDay(termsOf(taught.seats))
      : null;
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
    ...(resolved?.cohortOpens ? { cohortOpens: resolved.cohortOpens } : {}),
    ...(cohortOpened ? { cohortOpened } : {}),
    ...(classStarts ? { classStarts } : {}),
    ...(resolved?.hadPlan ? { hadPlan: resolved.hadPlan } : {}),
    ...(resolved?.proOverdue ? { proOverdue: resolved.proOverdue } : {}),
    ...(proFromTutor(resolved) ? { proFromTutor: true as const } : {}),
    ...(resolved?.ended ? { ended: resolved.ended } : {}),
    homeworkOpen,
    hasTutor: inCohort || taught.tutors.length > 0 || inSchool || onCode || homeworkOpen > 0,
    ...(hasOwnPlan ? { ownPlan: true } : {}),
    inSchool,
    meetings: meetingsOf(taught.seats),
    ...(schoolEnds ? { schoolEnds } : {}),
    onRoster: taught.tutors.length > 0,
    ...(onCode ? { onCode } : {}),
    hasChat: inCohort,
    ...(placedInClass ? { placedInClass } : {}),
    ...(refundedChat ? { refundedChat } : {}),
    showCalendar: showsCalendar(plan),
    ...(taught.failed || classUnread ? { taughtUnread: true } : {}),
  };
}
