import { describe, expect, it, vi } from "vitest";

/**
 * Data audit, 2026-12-04: a run that finishes reads the levels as they stood before it, leaving its
 * own answers (already saved) out, or the run's move would count them a second time. finishPlay must
 * pass its run's id. Every other read is a stub. Invented ids only.
 */
const m = vi.hoisted(() => ({ loadLevels72: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase({}).client;
  return { createAdminClient: () => db };
});
vi.mock("./levels72", () => ({
  loadLevels72: m.loadLevels72,
  saveLevels72: vi.fn(async () => undefined),
}));
vi.mock("./coins", () => ({
  bankCoins: vi.fn(async () => undefined),
  coinBalance: vi.fn(async () => 0),
  currentMultiplierRead: vi.fn(async () => 1),
  bankRunCoins: vi.fn(async (_c: string, _k: string, _s: string, earned: unknown) => earned),
  savedDays: vi.fn(async () => []),
}));
vi.mock("./pool72", () => ({ pool72: vi.fn(), skills72Of: vi.fn(async () => new Map()) }));

import { finishPlay } from "./play-runs";

describe("a finishing run's levels", () => {
  it("are read without the run's own answers", async () => {
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map() });
    const run = {
      id: "run-invented",
      studentId: "student",
      form: { play: { mode: "daily" }, sections: [] },
    } as never;
    await finishPlay(run, [], {} as never);
    expect(m.loadLevels72).toHaveBeenCalledWith("student", "run-invented");
  });
});

describe("a skill set finishing with a paid Second chance", () => {
  const answer = (n: number) => ({
    ordinal: n,
    sectionKey: "main",
    questionId: `invented-q${n}`,
    skillId: "invented-skill",
    difficulty: 2,
    studentAnswer: "A",
    isCorrect: n !== 3,
    usedHint: false,
    seconds: 30,
    answeredAt: "2026-12-04T19:00:00Z",
    levelBefore: null,
    levelAfter: null,
  });
  const finish = (rescued?: string) =>
    finishPlay(
      {
        id: "run-invented",
        studentId: "student",
        form: {
          play: { mode: "set", skillId: "m-circles", ...(rescued ? { rescued } : {}) },
          adaptive: { size: 5 },
          sections: [],
        },
      } as never,
      [1, 2, 3, 4, 5].map(answer) as never,
      {} as never
    );

  it("counts it and marks the result, so a later load does not put it in again", async () => {
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map() });
    const out = await finish("invented-q3");
    expect(out?.rescued).toBe("invented-q3");
    expect(out?.answers.find((a) => a.questionId === "invented-q3")?.rescued).toBe(true);
  });

  it("without one: no mark", async () => {
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map() });
    const out = await finish();
    expect(out).toBeDefined();
    expect(out?.rescued).toBeUndefined();
  });
});
