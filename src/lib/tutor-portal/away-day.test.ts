// Who is away is told by the tutor's own day, which marked them (away-actions.ts): late at night it can still be
// the day before for a student further west, or already the next one for a student further east.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
import { glance, type Person } from "./load";

const roster = (now: string, until: string, student: string | null) => {
  db.client = memorySupabase({
    exam_sittings: [],
    quiz_runs: [],
    quiz_run_responses: [],
    tutor_homework: [],
    flagged_questions: [],
  }).client;
  const person: Person = {
    id: "u1",
    clerk_id: "c1",
    first_name: "Ana",
    last_name: null,
    email: null,
    sat_test_date: null,
    created_at: "2026-12-01T10:00:00Z",
    time_zone: student,
  };
  return glance(
    [person],
    () => ({ track: "private", cohortId: null }),
    Date.parse(now),
    new Map(),
    new Map(),
    "America/New_York",
    new Map([["u1", until]])
  );
};

it("one marked as back after midnight is back, though it is still yesterday for them", async () => {
  // 12:24 AM on Jan 2 in New York, 11:24 PM on Jan 1 in Chicago
  const [s] = await roster("2027-01-02T05:24:00Z", "2027-01-02", "America/Chicago");
  expect(s).toMatchObject({ away: null, homework: "none" });
});

it("one marked as away until tomorrow is away, though it is already tomorrow for them", async () => {
  // 8 PM on Jan 1 in New York, 10 AM on Jan 2 in Tokyo
  const [s] = await roster("2027-01-02T01:00:00Z", "2027-01-02", "Asia/Tokyo");
  expect(s).toMatchObject({ away: "2027-01-02", slip: null, homework: "off" });
});
