import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  sittings: {} as Record<string, Record<string, unknown>>,
  advance: vi.fn(),
  learn: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("./service", () => ({ advance: m.advance }));
vi.mock("./learn-later", () => ({ learnLater: m.learn }));
vi.mock("./running", () => ({ stillRuns: (s: { running?: boolean }) => !!s.running }));
vi.mock("./store", () => ({
  sittingById: async (id: string) => m.sittings[id] ?? null,
  studentFacts: async () => ({ userId: "u1" }),
}));

import { endLeftExams } from "./end-left";

const NOW = new Date("2026-12-22T12:00:00Z");
const sitting = (id: string, started_at: string, over: object = {}) => {
  m.sittings[id] = {
    id,
    studentId: "s",
    form: 11,
    startedAt: started_at,
    completedAt: null,
    ...over,
  };
  return { id, started_at };
};

beforeEach(() => {
  m.sittings = {};
  m.learn.mockClear();
  m.advance.mockReset().mockImplementation(async (s: object) => ({
    sitting: { ...s, completedAt: "2026-12-20T17:14:00Z" },
    finishedNow: true,
  }));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("exams left until their time ran out", () => {
  it("are ended the oldest first", async () => {
    const late = sitting("b", "2026-12-20T15:00:00Z");
    const early = sitting("a", "2026-12-18T15:00:00Z");
    expect(await endLeftExams("s", [late, early], NOW)).toBe(true);
    expect(m.advance.mock.calls.map(([s]) => s.id)).toEqual(["a", "b"]);
    expect(m.learn).toHaveBeenCalledTimes(2);
  });

  it("leave one still running alone, and another student's", async () => {
    const mine = sitting("a", "2026-12-22T11:00:00Z", { running: true });
    const theirs = sitting("b", "2026-12-20T15:00:00Z", { studentId: "other" });
    expect(await endLeftExams("s", [mine, theirs], NOW)).toBe(false);
    expect(m.advance).not.toHaveBeenCalled();
  });

  it("count as over when another tab ended it meanwhile, without ending it twice", async () => {
    const done = sitting("a", "2026-12-20T15:00:00Z", { completedAt: "2026-12-20T17:14:00Z" });
    expect(await endLeftExams("s", [done], NOW)).toBe(true);
    expect(m.advance).not.toHaveBeenCalled();
  });

  it("do not stop at one that cannot be ended", async () => {
    const all = [sitting("a", "2026-12-18T15:00:00Z"), sitting("b", "2026-12-20T15:00:00Z")];
    m.advance.mockRejectedValueOnce(new Error("no database"));
    expect(await endLeftExams("s", all, NOW)).toBe(true);
  });
});
