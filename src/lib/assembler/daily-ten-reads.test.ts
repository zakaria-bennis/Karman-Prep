import { describe, expect, it, vi } from "vitest";

/**
 * Data audit review, 2026-12-04: the Daily 10's start read every answer twice, once for the levels
 * beside it and once for the ranking. openDailyTenRun now takes the reads its caller started, and a
 * Daily 10 already saved today is handed back as it is. Every read is a stub. Invented ids only.
 */
const m = vi.hoisted(() => ({
  saved: null as unknown,
  started: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student/skill-levels-server", () => ({
  startAnswerReads: m.started,
}));
vi.mock("./run-store", () => ({
  findRunByKey: vi.fn(async () => m.saved),
  loadResponses: vi.fn(async () => []),
  answeredInRuns: vi.fn(async () => new Map()),
  insertRun: vi.fn(),
}));
vi.mock("./run-view", () => ({ buildView: (run: { id: string }) => ({ runId: run.id }) }));
vi.mock("./plan-gate", () => ({ assertQuestionsLeft: vi.fn(async () => ({})) }));
vi.mock("@/lib/levels/server", () => ({
  loadStoredLevels: vi.fn(async () => {
    throw new Error("down");
  }),
  skillStateOf: vi.fn(),
}));
vi.mock("./mastery-by-skill", () => ({ masteryBySkill: vi.fn(async () => new Map()) }));
vi.mock("./bank", () => ({ loadAdmittedSample: vi.fn(), separateVariants: vi.fn() }));
vi.mock("@/lib/play/server/reviews", () => ({ loadReviewPool: vi.fn(), pickReviews: vi.fn() }));

import { openDailyTenRun } from "./daily-ten-run";

describe("the Daily 10's start", () => {
  it("uses the answer reads it is given, and hands back today's saved ten", async () => {
    m.saved = { id: "run-today" };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const reads = { practice: Promise.resolve([]), runs: Promise.resolve([]) };
    const opened = await openDailyTenRun("student", "America/Chicago", reads);
    expect(opened.run).toEqual({ id: "run-today" });
    expect(opened.view).toEqual({ runId: "run-today" });
    // no second read of every answer
    expect(m.started).not.toHaveBeenCalled();
    quiet.mockRestore();
  });
});
