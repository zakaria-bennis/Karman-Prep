// ============================================================
// The one check a saved test date passes, wherever it is saved (the account page, the sign-up
// answers, the onboarding questionnaire): after today in Central (src/lib/dates/test-day.ts), and for
// the SAT, one of College Board's dates (the sat_dates table with the static list filling any gap).
// Server only: it reads the table.
// ============================================================
import { centralDay } from "@/lib/dates/test-day";
import { upcomingSatDates } from "@/lib/dates/upcoming-sat-dates";
import { createAdminClient } from "@/lib/supabase/server";
import {
  MAX_DAYS_AHEAD,
  addDays,
  testDateProblem,
  type TestType,
} from "@/components/student-portal/settings/test-dates";

/** What a page may offer at `now`, from the same reading the check below uses, so a page never offers
 *  what the server refuses: the SAT dates (the table, with the static list filling any gap, and the
 *  same list when the table cannot be read), and the first and last day a PSAT date may be. */
export async function testDateChoices(now: Date | number = Date.now()): Promise<{
  satDates: string[];
  firstDay: string;
  lastDay: string;
}> {
  const today = centralDay(now);
  const { data, error } = await createAdminClient()
    .from("sat_dates")
    .select("test_date")
    .gt("test_date", today);
  if (error) console.warn("[sat-dates] read failed; using the static list:", error.message);
  const table = ((data ?? []) as { test_date: string }[]).map((r) => r.test_date);
  return {
    satDates: upcomingSatDates(table, now),
    firstDay: addDays(today, 1),
    lastDay: addDays(today, MAX_DAYS_AHEAD),
  };
}

/** Why this test and date cannot be saved at `now`, in the account page's own words, or null. */
export async function savedTestDateProblem(
  type: TestType,
  date: string | null,
  now: Date | number = Date.now()
): Promise<string | null> {
  if (date === null) return null;
  return testDateProblem(type, date, now, (await testDateChoices(now)).satDates);
}
