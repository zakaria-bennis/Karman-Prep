// A student's SAT date reads the same in the tutor's list and on the student's page: one that has passed is
// no date in both. Made-up students on a made-up database.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
import { glance, type Person } from "./load";
import { readSatDates } from "@/lib/student/sat-dates";

const NOW = Date.parse("2026-12-16T18:00:00Z");

/** The date in the list, once the page's own rule has been asked too. */
async function listed(saved: string | null) {
  const person: Person = {
    id: "user-1",
    clerk_id: "clerk-1",
    first_name: "Made",
    last_name: "Up",
    email: null,
    sat_test_date: saved,
    created_at: null,
    time_zone: null,
  };
  db.client = memorySupabase({
    users: [person],
    student_test_dates: [],
    exam_sittings: [],
    quiz_runs: [],
    quiz_run_responses: [],
    tutor_homework: [],
    flagged_questions: [],
  }).client;
  const [row] = await glance(
    [person],
    () => ({ track: "private", cohortId: null }),
    NOW,
    new Map(),
    new Map()
  );
  expect(row.testDate).toBe((await readSatDates("user-1", NOW)).chosen[0] ?? null);
  return row.testDate;
}

it("is none once it has passed, and the date while it is today or ahead", async () => {
  expect(await listed("2026-11-07")).toBeNull();
  expect(await listed(null)).toBeNull();
  expect(await listed("2026-12-16")).toBe("2026-12-16");
  expect(await listed("2027-05-01")).toBe("2027-05-01");
});

it("is the real date for one that was once listed a week off", async () => {
  expect(await listed("2027-03-13")).toBe("2027-03-06");
});
