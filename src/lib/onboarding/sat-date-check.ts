// ============================================================
// The one check a saved test date passes, wherever it is saved (the account page, the sign-up
// answers, the onboarding questionnaire): after today in Central (src/lib/dates/test-day.ts), and for
// the SAT, one of College Board's dates (the sat_dates table with the static list filling any gap).
// Server only: it reads the table.
// ============================================================
import { centralDay } from "@/lib/dates/test-day";
import { upcomingSatDates } from "@/lib/sat-dates-static";
import { createAdminClient } from "@/lib/supabase/server";
import { testDateProblem, type TestType } from "@/components/student-portal/settings/test-dates";

/** Why this test and date cannot be saved at `now`, in the account page's own words, or null. */
export async function savedTestDateProblem(
  type: TestType,
  date: string | null,
  now: Date | number = Date.now()
): Promise<string | null> {
  if (date === null) return null;
  const { data } = await createAdminClient()
    .from("sat_dates")
    .select("test_date")
    .gt("test_date", centralDay(now));
  const table = ((data ?? []) as { test_date: string }[]).map((r) => r.test_date);
  return testDateProblem(type, date, now, upcomingSatDates(table, now));
}
