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
  walletRead: vi.fn(async () => ({ coins: 0, keys: [] })),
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

import { BRIDGE } from "@/lib/portal/skill-bridge";
import { level72 } from "@/lib/skills/level72";
import { levelsBySubSkill } from "@/lib/student/skill-levels-server";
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
    expect(m.loadLevels72).toHaveBeenCalledWith("student", "run-invented", expect.anything());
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

describe("a skill set of fewer than 8, a Free plan's last questions", () => {
  const finish = (size: number) =>
    planPlay(
      {
        id: "run-invented",
        studentId: "student",
        form: { play: { mode: "set", skillId: "m-circles" }, adaptive: { size }, sections: [] },
      } as never,
      Array.from({ length: size }, (_, n) => ({
        ordinal: n,
        questionId: `invented-q${n}`,
        difficulty: 2,
        isCorrect: true,
        usedHint: false,
      })) as never,
      {} as never
    );

  it("moves no level and counts as no set, however well it went", async () => {
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map(), ok: true });
    for (const size of [3, 7]) {
      const out = await finish(size);
      expect(out?.play.level).toMatchObject({ from: 0, to: 0 });
      // the level it had is saved, so no screen reads a higher one from these answers
      expect(out?.writes.levels72).toEqual([
        { skillId: "m-circles", before: null, after: { level: 0, sets: 0, atRisk: false } },
      ]);
      // its answers are practice like any other
      expect(out?.play.answers).toHaveLength(size);
    }
    const full = await finish(8);
    expect(full?.play.level).toMatchObject({ from: 0, to: 1 });
    expect(full?.writes.levels72).toHaveLength(1);
  });

  it("three right in it show no Bronze on any screen, as the Library reads levels", async () => {
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map(), ok: true });
    const answers = [0, 1, 2].map((n) => ({
      subSkillId: BRIDGE["m-circles"][0],
      correct: true,
      hint: false,
      at: `2026-12-04T19:0${n}:00Z`,
    }));
    const subs = levelsBySubSkill(answers, Date.parse("2026-12-04T20:00:00Z"));
    const out = await finish(3);
    const saved = new Map((out?.writes.levels72 ?? []).map((l) => [l.skillId, l.after]));
    expect(level72("m-circles", new Map(), subs)).toBe(1);
    expect(level72("m-circles", saved, subs)).toBe(0);
  });

  it("leaves a level already saved as it is, its warning too", async () => {
    const row = { level: 2 as const, sets: 4, atRisk: true };
    m.loadLevels72.mockResolvedValue({
      levels: new Map([["m-circles", 2]]),
      stored: new Map([["m-circles", row]]),
      ok: true,
    });
    const out = await finish(7);
    expect(out?.play.level).toMatchObject({ from: 2, to: 2 });
    expect(out?.play.risks).toBeUndefined();
    expect(out?.writes.levels72).toEqual([]);
  });
});

describe("a Daily 10 on a skill at Silver", () => {
  const finish = async (level: 2 | 3, saved: boolean, isCorrect = true) => {
    const row = { level, sets: 4, atRisk: false };
    m.loadLevels72.mockResolvedValue({
      levels: new Map([["m-circles", level]]),
      stored: saved ? new Map([["m-circles", row]]) : new Map(),
      earned: new Set(["m-circles"]),
      ok: true,
    });
    return planPlay(
      {
        id: "run-invented",
        studentId: "student",
        scope: "2026-12-29",
        form: {
          play: { mode: "daily", skills: { "invented-q": { s: "m-circles", d: "Geometry" } } },
          sections: [],
        },
      } as never,
      [
        { ordinal: 0, questionId: "invented-q", difficulty: 2, isCorrect, studentAnswer: "A" },
      ] as never,
      { streak: 1 } as never
    );
  };

  it("got right it stays Silver, with no level-up coins: Gold is earned in a set", async () => {
    const out = await finish(2, true);
    expect(out?.play.moves).toEqual([]);
    expect(out?.writes.levels72).toEqual([]);
    expect(out?.play.coins.lines.map((l) => l.label)).not.toContain("Level up");
  });

  it("with no level saved, saves Silver, so its answers read as Gold on no screen", async () => {
    const out = await finish(2, false);
    expect(out?.play.moves).toEqual([]);
    expect(out?.writes.levels72).toEqual([
      { skillId: "m-circles", before: null, after: { level: 2, sets: 0, atRisk: false } },
    ]);
    const saved = new Map((out?.writes.levels72 ?? []).map((l) => [l.skillId, l.after]));
    const gold = { [BRIDGE["m-circles"][0]]: 4 as const };
    expect(level72("m-circles", new Map(), gold)).toBe(3);
    expect(level72("m-circles", saved, gold)).toBe(2);
  });

  it("leaves a Gold as it is, saved or not, and a first miss only warns", async () => {
    for (const saved of [true, false])
      expect((await finish(3, saved))?.writes.levels72).toEqual([]);
    expect((await finish(3, true, false))?.writes.levels72).toMatchObject([
      { after: { level: 3, atRisk: true } },
    ]);
  });
});

describe("a time trial's coins", () => {
  const paid = async (given: string[]) => {
    m.loadLevels72.mockResolvedValue({ levels: new Map(), stored: new Map(), ok: true });
    const out = await planPlay(
      {
        id: "run-invented",
        studentId: "student",
        kind: "time-trial",
        form: {
          play: { mode: "trial", scope: { kind: "section", section: "Math" } },
          sections: [],
        },
      } as never,
      given.map((studentAnswer, n) => ({
        ordinal: n,
        questionId: `invented-q${n}`,
        difficulty: 2,
        studentAnswer,
        isCorrect: false,
        usedHint: false,
      })) as never,
      {} as never
    );
    return out?.play.coins;
  };

  it("pays for finishing from half its questions answered, and nothing for a blank one", async () => {
    expect(await paid(["", "", "", "", "", ""])).toMatchObject({ total: 0, lines: [] });
    expect((await paid(["", "B", "", "", "C", ""]))?.lines).toEqual([]);
    expect((await paid(["", "B", "A", "", "C", ""]))?.lines).toMatchObject([{ label: "Finished" }]);
    // of five, two are not half
    expect((await paid(["", "B", "A", "", ""]))?.lines).toEqual([]);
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
      form: { play: { mode: "set", skillId: "m-circles" }, adaptive: { size: 8 }, sections: [] },
    } as never;
    const eight = Array.from({ length: 8 }, (_, n) => ({
      ordinal: n + 1,
      sectionKey: "main",
      questionId: `invented-q${n + 1}`,
      skillId: "invented-skill",
      difficulty: 2,
      studentAnswer: "A",
      isCorrect: true,
      usedHint: false,
      seconds: 30,
      answeredAt: "2026-12-04T19:00:00Z",
      levelBefore: null,
      levelAfter: null,
    }));
    const planned = await planPlay(set, eight as never, {} as never);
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
