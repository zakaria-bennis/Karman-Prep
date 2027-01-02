// The answers a tutor's list counts for this week: read by student, beside the list's other reads.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
import { glance, type Person } from "./load";

const NOW = Date.parse("2026-12-16T18:00:00Z");
const person = (n: number): Person => ({
  id: `user-${n}`,
  clerk_id: `clerk-${n}`,
  first_name: `S${String(n).padStart(2, "0")}`,
  last_name: null,
  email: null,
  sat_test_date: null,
  created_at: null,
  time_zone: null,
});
const run = (id: string, who: string, at: string) => ({
  id,
  student_id: who,
  kind: "practice",
  scope: null,
  started_at: at,
  completed_at: null,
});
const answer = (id: string, run_id: string, who: string, at: string, said = "A") => ({
  id,
  run_id,
  student_id: who,
  answered_at: at,
  student_answer: said,
});

it("counts each student's own answers of the last seven days, none that ran out of time", async () => {
  db.client = memorySupabase({
    exam_sittings: [],
    quiz_runs: [
      run("r1", "clerk-1", "2026-12-14T10:00:00Z"),
      run("r2", "clerk-24", "2026-12-15T10:00:00Z"),
      run("other", "not-theirs", "2026-12-15T10:00:00Z"),
      // begun over sixty days ago: not part of the list's window, as before
      run("ancient", "clerk-2", "2026-09-01T10:00:00Z"),
    ],
    quiz_run_responses: [
      answer("a", "r1", "clerk-1", "2026-12-14T10:01:00Z"),
      answer("b", "r1", "clerk-1", "2026-12-14T10:02:00Z"),
      answer("c", "r1", "clerk-1", "2026-12-14T10:03:00Z", ""),
      answer("d", "r1", "clerk-1", "2026-12-01T10:03:00Z"),
      answer("e", "r2", "clerk-24", "2026-12-15T11:00:00Z"),
      answer("f", "other", "not-theirs", "2026-12-15T11:00:00Z"),
      answer("g", "ancient", "clerk-2", "2026-12-15T11:00:00Z"),
    ],
    tutor_homework: [],
    flagged_questions: [],
  }).client;
  const roster = await glance(
    Array.from({ length: 25 }, (_, i) => person(i)),
    () => ({ track: "private", cohortId: null }),
    NOW,
    new Map(),
    new Map()
  );
  const active = roster.filter((s) => s.week > 0).map((s) => [s.clerkId, s.week, s.lastActive]);
  expect(active).toEqual([
    ["clerk-1", 2, "2026-12-14T10:02:00Z"],
    ["clerk-24", 1, "2026-12-15T11:00:00Z"],
  ]);
});

it("counts answers and finished practice as work, never a practice only opened", async () => {
  const done = {
    ...run("done", "clerk-2", "2026-12-15T10:00:00Z"),
    completed_at: "2026-12-15T10:30:00Z",
  };
  db.client = memorySupabase({
    exam_sittings: [],
    quiz_runs: [
      run("opened", "clerk-1", "2026-12-16T17:00:00Z"),
      // worked on before this week's answers begin
      run("old", "clerk-1", "2026-12-06T10:00:00Z"),
      run("new", "clerk-3", "2026-12-16T17:00:00Z"),
      done,
    ],
    quiz_run_responses: [],
    tutor_homework: [],
    flagged_questions: [],
  }).client;
  const roster = await glance(
    [1, 2, 3].map((n) => ({ ...person(n), created_at: "2026-12-01T10:00:00Z" })),
    () => ({ track: "code", cohortId: null }),
    NOW,
    new Map(),
    new Map()
  );
  expect(roster.map((s) => [s.lastActive, s.slip])).toEqual([
    ["2026-12-06T10:00:00Z", "quiet"],
    ["2026-12-15T10:30:00Z", null],
    [null, "quiet"],
  ]);
});
