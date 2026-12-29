import { beforeEach, expect, it, vi } from "vitest";

/**
 * A time trial set aside as abandoned (time-trial-run.ts, abandonStaleTrial) is over. A second tab
 * still holding it, whose timer runs out, is refused outright: no answers graded, no round
 * recorded, no coins. Every database call is stood in for; invented question ids.
 */
const m = vi.hoisted(() => ({
  run: null as unknown,
  // what a read of the run gives after the answers are saved (another tab's Start may have set it
  // aside meanwhile)
  later: null as unknown,
  inserted: [] as unknown[],
  finished: 0,
  rounds: 0,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database call is expected");
  },
}));
vi.mock("./run-store", () => ({
  getOwnedRun: vi.fn(async () => m.run),
  loadResponses: async () => [],
  // another tab sets the round aside while its answers are being saved
  insertResponses: async (_id: string, rows: unknown[]) => {
    m.inserted.push(...rows);
    if (m.later) m.run = m.later;
  },
  insertResponsesReturning: async (_id: string, rows: unknown[]) => rows,
  updateRun: async () => undefined,
  tokensForRun: async () => 0,
  answeredInRuns: async () => new Map(),
  dailyTenDays: async () => [],
  findOpenRun: async () => null,
  findRunByKey: async () => null,
  insertRun: async () => null,
  latestRunOfKind: async () => null,
}));
vi.mock("./run-picks", async (real) => ({
  ...(await real<object>()),
  loadPicks: async () => ({}),
}));
vi.mock("./finish-run", () => ({
  finishIfDue: async (r: unknown) => r,
  finishRun: async (r: unknown) => (m.finished++, { run: r, won: true }),
  isDue: () => true,
  viewAfterFinish: (r: unknown) => r,
}));
vi.mock("./time-trial-run", () => ({
  finishTimeTrial: async (r: unknown) => (m.rounds++, r),
}));
vi.mock("@/lib/levels/server", () => ({
  loadStoredLevels: async () => new Map(),
  saveLevels: async () => undefined,
  skillStateOf: () => undefined,
}));
vi.mock("@/lib/quiz/points", () => ({ awardForAnswer: async () => 10 }));
vi.mock("./plan-gate", () => ({
  assertQuestionsLeft: async () => ({ questionsLeft: null, questionLimit: null, maxDifficulty: 7 }),
  assertNotProOnly: () => undefined,
}));
vi.mock("./hand-in-turn", () => ({
  inHandInTurn: async (_id: string, work: () => Promise<unknown>) => work(),
}));
vi.mock("./pace-guard", () => ({ assertTrialPace: async () => undefined }));
vi.mock("@/lib/play/server/play-runs", () => ({ nextEndless: () => null, playOver: () => false }));
vi.mock("@/lib/play/server/plan-play", () => ({ planPlay: async () => undefined }));
vi.mock("@/lib/play/server/generated", () => ({ topUpEndless: async (r: unknown) => r }));
vi.mock("./diagnostic-record", () => ({
  nextDiagnosticRun: async () => null,
  recordDiagnosticResult: async () => undefined,
}));

import { submitSection } from "./runs";

const runId = "11111111-1111-4111-8111-111111111111";
const q1 = "0de00000-0000-4000-8000-000000000001";
const snapshot = {
  binding: { questionId: q1, catalogSkillId: "skill" },
  student: { difficulty_level: 2, answer_format: "multiple_choice", answer_choices: [] },
  answer: { correctAnswer: "B", numericTolerance: null },
};
const trial = (scope: string) => ({
  id: runId,
  studentId: "student-1",
  kind: "time-trial",
  runKey: "time-trial:trial:skill:x:1",
  scope,
  form: {
    title: "Time trial",
    grading: "end",
    sections: [{ key: "m1", title: "Round 1", subject: "math", seconds: 600, questionIds: [q1] }],
  },
  snapshots: [snapshot],
  sequence: [],
  startedAt: "2026-12-07T18:00:00.000Z",
  completedAt: null,
  result: null,
});
const submit = () =>
  submitSection("student-1", { runId, sectionKey: "m1", answers: { [q1]: "B" }, seconds: 600 });

beforeEach(() => {
  m.later = null;
  m.inserted = [];
  m.finished = 0;
  m.rounds = 0;
});

it("refuses a submit for a round already set aside: nothing graded, recorded or paid", async () => {
  m.run = trial("abandoned:trial:skill:x");
  await expect(submit()).rejects.toThrow("Practice session is unavailable");
  expect(m.inserted).toHaveLength(0);
  expect(m.finished).toBe(0);
  expect(m.rounds).toBe(0);
});

it("refuses a submit set aside while it was on its way: never finished, so no round and no coins", async () => {
  m.run = trial("trial:skill:x");
  m.later = trial("abandoned:trial:skill:x");
  await expect(submit()).rejects.toThrow("Practice session is unavailable");
  expect(m.finished).toBe(0);
  expect(m.rounds).toBe(0);
});

it("a round still open finishes as before", async () => {
  m.run = trial("trial:skill:x");
  await submit();
  expect(m.inserted).toHaveLength(1);
  expect(m.finished).toBe(1);
  expect(m.rounds).toBe(1);
});
