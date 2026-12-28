// The predicted score in a tutor's student list is the one on the student's own Progress page: the same
// rule, whatever the student took. Made-up students on a made-up database.
import { describe, expect, it, vi } from "vitest";
import { predictionOf, scoredExams, type ScoreRows } from "@/lib/portal/predicted";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
import { glance, type Person } from "./load";

const NOW = Date.parse("2026-12-16T18:00:00Z");
const exam = (at: string, total: number, form = 1) => ({
  id: `${at}-${form}`,
  form,
  completed_at: at,
  result: {
    total,
    reading: { score: total / 2, right: 20, scored: 50 },
    math: { score: total / 2, right: 20, scored: 40 },
  },
});
const run = (kind: string, at: string, total: number) => ({
  id: `${kind}-${at}`,
  kind,
  scope: null,
  started_at: at,
  completed_at: at,
  result: { total: 90, right: 50, predicted: { total, reading: total / 2, math: total / 2 } },
});
type Took = { exams?: object[]; runs?: object[]; ranges?: ScoreRows["diagnostics"] };

/** What the list shows for a student who took these. */
async function listed({ exams = [], runs = [], ranges = [] }: Took) {
  db.client = memorySupabase({
    exam_sittings: exams.map((x) => ({ ...x, student_id: "clerk-1" })),
    quiz_runs: runs.map((x) => ({ ...x, student_id: "clerk-1" })),
    diagnostic_results: ranges.map((x, i) => ({ id: `d${i}`, user_id: "user-1", ...x })),
    quiz_run_responses: [],
    tutor_homework: [],
    flagged_questions: [],
  }).client;
  const person: Person = {
    id: "user-1",
    clerk_id: "clerk-1",
    first_name: "Made",
    last_name: "Up",
    email: null,
    sat_test_date: null,
    created_at: null,
  };
  const [row] = await glance(
    [person],
    () => ({ track: "cohort", cohortId: null }),
    NOW,
    new Map(),
    new Map()
  );
  const own = predictionOf(
    scoredExams({
      sittings: exams as ScoreRows["sittings"],
      runs: (runs as ReturnType<typeof run>[]).map((r) => ({ ...r, ...r.result })),
      diagnostics: ranges,
    }),
    NOW
  ).now;
  expect(row.predicted).toBe(own);
  return row.predicted;
}

const FIRST = exam("2026-12-01T18:00:00Z", 1000, 99);
const range = { taken_at: "2026-09-01T15:00:00Z", score_range_low: 900, score_range_high: 1000 };

describe("the predicted score in the tutor's list", () => {
  it("is none after one exam, then the latest", async () => {
    expect(await listed({ exams: [FIRST] })).toBeNull();
    expect(await listed({ exams: [exam("2026-12-08T18:00:00Z", 1100), FIRST] })).toBe(1100);
  });

  it("counts two exams on one day once", async () => {
    expect(await listed({ exams: [FIRST, exam("2026-12-01T22:00:00Z", 1100)] })).toBeNull();
  });

  it("counts a diagnostic or an older test as Progress does, however long ago", async () => {
    expect(await listed({ ranges: [range] })).toBeNull();
    expect(await listed({ ranges: [range], exams: [FIRST] })).toBe(1000);
    const old = run("full-test", "2026-08-01T15:00:00Z", 980);
    expect(await listed({ runs: [old] })).toBeNull();
    expect(await listed({ runs: [old], exams: [FIRST] })).toBe(1000);
  });

  it("leaves out an exam with half a result", async () => {
    const half = { ...exam("2026-12-08T18:00:00Z", 1100), result: { total: 1100 } };
    expect(await listed({ exams: [FIRST, half] })).toBeNull();
  });
});
