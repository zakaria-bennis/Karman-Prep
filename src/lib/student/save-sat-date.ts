import "server-only";
/*
 * The one writer of a student's saved SAT date (users.sat_test_date) and test (users.test_type)
 * (review of PR 477, 2026-12-08). Every place that saves one goes through here: the account page
 * (actionSaveTest), the onboarding questionnaire (/api/onboarding/submit), the sign-up answers
 * (saveAnswersAction) and a claimed Cohort reservation (reserve/service.ts). It holds three rules:
 *
 * - the date passes the account page's check (sat-date-check.ts): after today in Central, and for the
 *   SAT one of College Board's dates;
 * - a saved date is never cleared once its SAT day has begun: with no date a package's access stays
 *   open (purchase-access.ts), so clearing would reopen a Private or Cohort purchase that has ended;
 * - a date still ahead lets a package paid late count again, so the Practice or Pro plan it kept ends
 *   now (package-rules.ts endKeptPlans). That never fails the save: a plan Stripe will not end is
 *   tried again on the student's next portal load, and the founder is told.
 *
 * It also keeps the date in student_test_dates (migration 20261209120000), where a student will hold
 * several dates (part D). Nothing reads that table yet; a failed write there is logged and never fails
 * the save, and the D-5 migration reconciles the table with users.sat_test_date before anything does.
 *
 * The browser cannot write the users table itself: UPDATE on public.users is revoked from anon and
 * authenticated (migration 20261005203921), and no INSERT policy exists on it.
 */
import { savedTestDateProblem } from "@/lib/onboarding/sat-date-check";
import { testDateOpen } from "@/lib/dates/test-day";
import { endKeptPlans } from "@/lib/checkout/package-rules";
import { untypedAdmin } from "@/lib/school/db";
import type { TestType } from "@/components/student-portal/settings/test-dates";

export type SatDateSave =
  | { ok: true; ended: string[] }
  /** invalid: the date fails the check (`problem` is the account page's own words); passed: a date
   *  whose SAT day has begun cannot be cleared; read and write: the database failed. */
  | { ok: false; why: "invalid" | "passed" | "read" | "write"; problem?: string };

/** Who saved the date, kept on its row in student_test_dates. */
export type SatDateSource = "student" | "onboarding" | "reserve";

/**
 * Saves the student's test and date (null: not registered yet) with any other columns of theirs in
 * the same update (`also`), keyed by their Clerk id. Never throws.
 */
export async function saveSatDate(
  clerkId: string,
  change: { testType: TestType; testDate: string | null; source: SatDateSource },
  also: Record<string, unknown> = {}
): Promise<SatDateSave> {
  const { testType, testDate, source } = change;
  let problem: string | null;
  try {
    problem = await savedTestDateProblem(testType, testDate);
  } catch {
    return { ok: false, why: "read" };
  }
  if (problem) return { ok: false, why: "invalid", problem };
  const db = untypedAdmin();
  if (testDate === null) {
    const { data, error } = await db
      .from("users")
      .select("sat_test_date")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (error) return { ok: false, why: "read" };
    const saved = (data as { sat_test_date?: string | null } | null)?.sat_test_date ?? null;
    if (saved && !testDateOpen(saved)) return { ok: false, why: "passed" };
  }
  const { error } = await db
    .from("users")
    .update({ ...also, test_type: testType, sat_test_date: testDate })
    .eq("clerk_id", clerkId);
  if (error) {
    console.error("[sat-date] save failed:", error.message);
    return { ok: false, why: "write" };
  }
  await keepTestDate(db, clerkId, testDate, source);
  let ended: string[] = [];
  if (testDate && testDateOpen(testDate))
    ended = await endKeptPlans(clerkId).catch((e: unknown) => {
      console.error("[sat-date] ending a kept plan failed:", e);
      return [];
    });
  return { ok: true, ended };
}

/**
 * Makes the student's live rows in student_test_dates match the date just saved: any other live date
 * is marked removed (each account holds one date until part D's My SAT), and the saved one is added if
 * it is not there. Never throws: a failure is logged and the D-5 reconcile repairs it.
 */
export async function keepTestDate(
  db: ReturnType<typeof untypedAdmin>,
  clerkId: string,
  testDate: string | null,
  source: SatDateSource
): Promise<void> {
  try {
    const { data: user, error: readError } = await db
      .from("users")
      .select("id")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (readError) throw readError;
    const id = (user as { id?: string } | null)?.id;
    if (!id) throw new Error("no account");
    const table = () => db.from("student_test_dates");
    const { data: live, error: liveError } = await table()
      .select("id, test_date")
      .eq("user_id", id)
      .is("removed_at", null);
    if (liveError) throw liveError;
    const rows = (live ?? []) as { id: string; test_date: string }[];
    const gone = rows.filter((r) => r.test_date !== testDate).map((r) => r.id);
    if (gone.length) {
      const { error } = await table()
        .update({ removed_at: new Date().toISOString(), removed_by: id })
        .in("id", gone);
      if (error) throw error;
    }
    if (testDate && !rows.some((r) => r.test_date === testDate)) {
      const { error } = await table().insert({
        user_id: id,
        test_date: testDate,
        source,
        added_by: id,
      });
      // a save racing this one already added it: the unique live index keeps one row
      if (error && error.code !== "23505") throw error;
    }
  } catch (e) {
    console.error(
      "[sat-date] student_test_dates not updated:",
      (e as { message?: string })?.message ?? e
    );
  }
}
