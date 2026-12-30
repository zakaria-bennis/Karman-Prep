// The come-back email and the Cohort: a student waiting for their class has a study plan to come back to; one
// whose class has started has its homework instead. Invented students.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
vi.mock("server-only", () => ({}));
import { comeBack } from "./student";

const now = new Date("2027-01-20T23:00:00.000Z"); // 5 pm Central
const person = (id: string) => ({
  id,
  clerk_id: `user_${id}`,
  email: `${id}@example.com`,
  first_name: id,
  last_name: null,
  role: "student",
  time_zone: "America/Chicago",
  goal_sat_score: null,
  created_at: "2026-12-01T00:00:00.000Z",
});
const session = (cohort_id: string, scheduled_start: string, status = "scheduled") => ({
  id: `${cohort_id}-${status}`,
  cohort_id,
  scheduled_start,
  status,
});

it("reaches a student whose class has not started, or is over, and no one in a class now", async () => {
  const ids = ["alone", "waiting", "called-off", "in-class", "finished"];
  const { client } = memorySupabase({
    users: ids.map(person),
    study_plan_days: ids.map((user_id) => ({ user_id, day: "2027-01-13", tasks: [] })),
    cohorts: [
      { id: "waiting", sat_date: "2027-05-01" },
      { id: "called-off", sat_date: "2027-05-01" },
      { id: "in-class", sat_date: "2027-03-06" },
      { id: "finished", sat_date: "2026-12-05" },
    ],
    cohort_members: ids.slice(1).map((id) => ({ user_id: id, cohort_id: id, left_at: null })),
    sessions: [
      session("waiting", "2027-03-01T23:00:00.000Z"),
      session("called-off", "2027-01-11T23:00:00.000Z", "cancelled"),
      session("in-class", "2027-01-11T23:00:00.000Z"),
      session("finished", "2026-10-11T23:00:00.000Z"),
    ],
  });
  const due = await comeBack({ db: client as never, now, since: now.toISOString() });
  expect(due.map((d) => d.userId).sort()).toEqual(["alone", "called-off", "finished", "waiting"]);
});
