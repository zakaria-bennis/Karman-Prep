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
 * It also keeps the date in student_test_dates (migration 20261209120000), where a student holds
 * several dates (part D-5, My SAT; src/lib/student/sat-dates.ts). users.sat_test_date stays "the next
 * date": with several, the caller passes them all (`chosen`) and the nearest is the one saved here.
 * A caller with one SAT date (onboarding, Welcome, the sign-up answers, a claimed Cohort reservation,
 * the roll to the next date) ADDS it to the dates the student already holds and removes none, and the
 * nearest of them all is saved as next. Only "not sure yet" (null) clears the list, and a PSAT date
 * replaces it, as before.
 *
 * A saved date whose SAT has passed, about to be replaced, first ends every package with no end of
 * its own that started before that SAT (tie-purchases.ts). If that fails, the date is not replaced.
 * Nothing is tied while a date is still ahead, so dates stay freely changeable until their SAT.
 * A failed write to the table is logged and never fails the save.
 *
 * The browser cannot write the users table itself: UPDATE on public.users is revoked from anon and
 * authenticated (migration 20261005203921), and no INSERT policy exists on it.
 */
import { savedTestDateProblem } from "@/lib/onboarding/sat-date-check";
import { nearestTestDate, savedTestDatePassed, testDateOpen } from "@/lib/dates/test-day";
import { endKeptPlans } from "@/lib/checkout/package-rules";
import { tiePassedSat } from "@/lib/plans/tie-purchases";
import { untypedAdmin } from "@/lib/school/db";
import type { TestType } from "@/components/student-portal/settings/test-dates";

export type SatDateSave =
  | { ok: true; ended: string[] }
  /** invalid: the date fails the check (`problem` is the account page's own words); passed: a date
   *  whose SAT day has begun cannot be cleared; read and write: the database failed. */
  | { ok: false; why: "invalid" | "passed" | "read" | "write"; problem?: string };

/** Where the date came from, kept on its row in student_test_dates. The student chose it on the
 *  account page or in the questionnaire; "reserve" is the cohort's own SAT, set when a reservation is
 *  claimed, which nobody chose for this account. */
export type SatDateSource = "student" | "onboarding" | "reserve";

/**
 * Saves the student's test and date (null: not registered yet) with any other columns of theirs in
 * the same update (`also`), keyed by their Clerk id. Never throws.
 */
export async function saveSatDate(
  clerkId: string,
  change: {
    testType: TestType;
    testDate: string | null;
    source: SatDateSource;
    /** Every date the student holds (My SAT), `testDate` being the nearest. Absent: the one date
     *  is added to those the student holds. Each one is checked by the caller (sat-dates.ts). */
    chosen?: readonly string[];
  },
  also: Record<string, unknown> = {}
): Promise<SatDateSave> {
  const { testType, source } = change;
  let { testDate, chosen } = change;
  let problem: string | null;
  try {
    problem = await savedTestDateProblem(testType, testDate);
  } catch {
    return { ok: false, why: "read" };
  }
  if (problem) return { ok: false, why: "invalid", problem };
  const db = untypedAdmin();
  const me = await accountOf(db, clerkId);
  if (me === undefined) return { ok: false, why: "read" };
  let addOnly = false;
  if (testDate && !chosen && testType === "sat") {
    // one SAT date adds to the student's list and removes none; the nearest of them all is next
    const held = me ? await heldDates(db, me) : [];
    if (held) {
      chosen = [...new Set([...held, testDate])].sort();
      testDate = nearestTestDate(chosen) ?? testDate;
      addOnly = true;
    }
  }
  if (testDate === null && me?.saved && !testDateOpen(me.saved))
    return { ok: false, why: "passed" };
  // the passed date this save replaces first ends the packages bought for it (tie-purchases.ts); if
  // that fails, the date is not replaced, so neither half is done
  const before = me?.saved ?? null;
  if (before && savedTestDatePassed(before) && before !== testDate) {
    try {
      await tiePassedSat(clerkId, before);
    } catch (e) {
      console.error("[sat-date] ending packages at the passed SAT failed:", e);
      return { ok: false, why: "write" };
    }
  }
  const { data: saved, error } = await db
    .from("users")
    .update({ ...also, test_type: testType, sat_test_date: testDate })
    .eq("clerk_id", clerkId)
    .select("id");
  if (error) {
    console.error("[sat-date] save failed:", error.message);
    return { ok: false, why: "write" };
  }
  const userId = ((saved ?? []) as { id?: string }[])[0]?.id ?? null;
  await keepTestDate(db, userId, testDate, source, chosen, addOnly);
  let ended: string[] = [];
  if (testDate && testDateOpen(testDate))
    ended = await endKeptPlans(clerkId).catch((e: unknown) => {
      console.error("[sat-date] ending a kept plan failed:", e);
      return [];
    });
  return { ok: true, ended };
}

/** The account's id and saved date (YYYY-MM-DD); null with no account, undefined when it cannot be
 *  read. */
async function accountOf(
  db: ReturnType<typeof untypedAdmin>,
  clerkId: string
): Promise<{ id: string; saved: string | null } | null | undefined> {
  const { data, error } = await db
    .from("users")
    .select("id, sat_test_date")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error) return undefined;
  const user = data as { id: string; sat_test_date: string | null } | null;
  return user ? { id: user.id, saved: user.sat_test_date?.slice(0, 10) ?? null } : null;
}

/** The dates a student holds that are not behind them (their next date on its test day counts), or
 *  null when they cannot be read: the one date is then saved on its own, as before. */
async function heldDates(
  db: ReturnType<typeof untypedAdmin>,
  me: { id: string; saved: string | null }
): Promise<string[] | null> {
  try {
    const { data: rows, error } = await db
      .from("student_test_dates")
      .select("test_date")
      .eq("user_id", me.id)
      .is("removed_at", null);
    if (error) throw error;
    const all = [
      ...((rows ?? []) as { test_date: string }[]).map((r) => r.test_date.slice(0, 10)),
      ...(me.saved ? [me.saved] : []),
    ];
    return [...new Set(all.filter((d) => !savedTestDatePassed(d)))];
  } catch (e) {
    console.error("[sat-date] held dates not read:", (e as { message?: string })?.message ?? e);
    return null;
  }
}

/**
 * Makes the student's live rows in student_test_dates match the date just saved: any other live date
 * is marked removed, and the saved one is added if it is not there. With `chosen` (My SAT, several
 * dates) the live rows match that list instead, and a date whose test day has passed is left as it
 * is: it was the student's, and is never listed or chosen again. `id` is the account the save updated (null: it matched none). added_by and
 * removed_by name who acted: the student for their own choice, nobody for the cohort's date set at a
 * claim. Never throws: a failure is logged and the D-5 reconcile repairs it.
 */
export async function keepTestDate(
  db: ReturnType<typeof untypedAdmin>,
  id: string | null,
  testDate: string | null,
  source: SatDateSource,
  chosen?: readonly string[],
  /** Add the dates in `chosen` and remove none (a one-date save, the roll). */
  addOnly = false
): Promise<void> {
  try {
    if (!id) throw new Error("no account");
    const actor = source === "reserve" ? null : id;
    const table = () => db.from("student_test_dates");
    const { data: live, error: liveError } = await table()
      .select("id, test_date")
      .eq("user_id", id)
      .is("removed_at", null);
    if (liveError) throw liveError;
    const rows = (live ?? []) as { id: string; test_date: string }[];
    const keep = chosen ? new Set(chosen) : new Set(testDate ? [testDate] : []);
    const gone = addOnly
      ? []
      : rows
          .filter((r) => !keep.has(r.test_date) && (!chosen || testDateOpen(r.test_date)))
          .map((r) => r.id);
    if (gone.length) {
      const { error } = await table()
        .update({ removed_at: new Date().toISOString(), removed_by: actor })
        .in("id", gone);
      if (error) throw error;
    }
    for (const day of keep) {
      if (rows.some((r) => r.test_date === day)) continue;
      const { error } = await table().insert({
        user_id: id,
        test_date: day,
        source,
        added_by: actor,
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
