import { describe, expect, it, vi } from "vitest";

/**
 * Data audit, 2026-12-04: a run that finishes reads the levels as they stood before it, leaving its
 * own answers (already saved) out, or the run's move would count them a second time. planPlay must
 * pass its run's id. Every other read is a stub. Invented ids only.
 */
const m = vi.hoisted(() => ({
  loadLevels72: vi.fn(),
  order: [] as string[],
  // whether settling earlier runs changed anything (a coin banked, a Second chance put in)
  settled: false,
}));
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
vi.mock("./coins", async (actual) => ({
  ...(await actual<typeof import("./coins")>()),
  coinBalance: vi.fn(async () => 0),
  currentMultiplierRead: vi.fn(async () => 1),
  savedDays: vi.fn(async () => []),
}));
vi.mock("./pool72", () => ({ pool72: vi.fn(), skills72Of: vi.fn(async () => new Map()) }));
vi.mock("./unpaid-coins", () => ({
  settleEarlierRuns: vi.fn(async () => {
    m.order.push("settle earlier runs: start");
    await new Promise((go) => setTimeout(go, 5));
    m.order.push("settle earlier runs: done");
    return m.settled;
  }),
}));

import { planPlay } from "./plan-play";

describe("a finishing run's levels", () => {
  it("are read without the run's own answers", async () => {
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map(), ok: true });
    const run = {
      id: "run-invented",
      studentId: "student",
      form: { play: { mode: "daily" }, sections: [] },
    } as never;
    await planPlay(run, [], {} as never);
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
    planPlay(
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
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map(), ok: true });
    const out = (await finish("invented-q3"))?.play;
    expect(out?.rescued).toBe("invented-q3");
    expect(out?.answers.find((a) => a.questionId === "invented-q3")?.rescued).toBe(true);
  });

  it("without one: no mark", async () => {
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map(), ok: true });
    const out = (await finish())?.play;
    expect(out).toBeDefined();
    expect(out?.rescued).toBeUndefined();
  });
});

describe("a finish whose levels could not be read", () => {
  it("reads once more, then finishes with no level change and no level or set count written", async () => {
    // a failed read reads as none: a set saved from it would reset the level and the set count. The
    // run still finishes, so the student gets their ending (review of PR 411, 2026-12-06)
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.loadLevels72.mockReset();
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map(), ok: false });
    const set = {
      id: "run-invented",
      studentId: "student",
      form: { play: { mode: "set", skillId: "m-circles" }, adaptive: { size: 1 }, sections: [] },
    } as never;
    const planned = await planPlay(set, [], {} as never);
    expect(m.loadLevels72).toHaveBeenCalledTimes(2);
    expect(planned?.play.level).toBeUndefined();
    expect(planned?.writes.levels72).toEqual([]);
    const daily = {
      id: "run-invented",
      studentId: "student",
      form: { play: { mode: "daily" }, sections: [] },
    } as never;
    const day = await planPlay(daily, [], {} as never);
    expect(day?.play.moves).toEqual([]);
    expect(day?.writes.levels72).toEqual([]);
    quiet.mockRestore();
  });

  it("a second read that works is used", async () => {
    m.loadLevels72.mockReset();
    m.loadLevels72
      .mockResolvedValueOnce({ levels: new Map(), stored: new Map(), ok: false })
      .mockResolvedValue({
        levels: new Map([["m-circles", 1]]),
        stored: new Map([["m-circles", { level: 1, sets: 2 }]]),
        ok: true,
      });
    const set = {
      id: "run-invented",
      studentId: "student",
      form: { play: { mode: "set", skillId: "m-circles" }, adaptive: { size: 1 }, sections: [] },
    } as never;
    const one = [
      {
        ordinal: 1,
        sectionKey: "main",
        questionId: "invented-q1",
        skillId: "invented-skill",
        difficulty: 2,
        studentAnswer: "A",
        isCorrect: true,
        usedHint: false,
        seconds: 30,
        answeredAt: "2026-12-04T19:00:00Z",
        levelBefore: null,
        levelAfter: null,
      },
    ];
    const planned = await planPlay(set, one as never, {} as never);
    expect(planned?.writes.levels72).toEqual([
      {
        skillId: "m-circles",
        before: { level: 1, sets: 2 },
        after: expect.objectContaining({ sets: 3 }),
      },
    ]);
  });

  it("endless saves no level, so it still finishes", async () => {
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map(), ok: false });
    const endless = {
      id: "run-invented",
      studentId: "student",
      scope: "endless:invented",
      form: { play: { mode: "endless" }, sections: [] },
    } as never;
    expect((await planPlay(endless, [], {} as never))?.writes.levels72).toEqual([]);
  });
});

describe("a finish and earlier runs' unpaid coins and paid Second chances", () => {
  const set = {
    id: "run-invented",
    studentId: "student",
    form: { play: { mode: "set", skillId: "m-circles" }, adaptive: { size: 1 }, sections: [] },
  } as never;
  const reads = () => {
    m.order = [];
    m.loadLevels72.mockReset();
    m.loadLevels72.mockImplementation(async () => {
      m.order.push("read levels");
      return { levels: new Map(), stored: new Map(), ok: true };
    });
  };

  it("nothing to settle: the reads do not wait for it (no extra round trip)", async () => {
    reads();
    m.settled = false;
    await planPlay(set, [], {} as never);
    expect(m.order).toEqual([
      "settle earlier runs: start",
      "read levels",
      "settle earlier runs: done",
    ]);
  });

  it("something settled (a rescue saved a level): the levels are read again after it", async () => {
    // otherwise a rescue saving level 3 is written over by this finish's move from the level 2 it
    // read a moment earlier
    reads();
    m.settled = true;
    await planPlay(set, [], {} as never);
    expect(m.order).toEqual([
      "settle earlier runs: start",
      "read levels",
      "settle earlier runs: done",
      "read levels",
    ]);
    m.settled = false;
  });
});
