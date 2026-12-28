// The Daily 10's candidate cache path (daily-ten-cache.ts): every fall-over reason returns null with
// one log line, and a usable cache gives a bank read by id. Every read is a stub. Invented ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  byIds: vi.fn(),
  signal: undefined as AbortSignal | undefined,
  ends: undefined as number | undefined,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    rpc: (...args: unknown[]) => ({
      abortSignal: (signal: AbortSignal) => {
        m.signal = signal;
        return m.rpc(...args);
      },
    }),
  }),
}));
vi.mock("@/lib/perf/start-timing", () => ({ startEndsAt: () => m.ends }));
vi.mock("./bank", async (real) => ({
  ...(await real<typeof import("./bank")>()),
  loadAdmittedBank: m.byIds,
}));
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import {
  CACHE_BUDGET_MS,
  CACHE_MAX_AGE_MS,
  candidatesOf,
  idsToRead,
  loadCachedDailyBank,
  type Select,
} from "./daily-ten-cache";

const reading = CATALOG_SKILLS.filter((s) => s.subject !== "math").map((s) => s.id);
const math = CATALOG_SKILLS.filter((s) => s.subject === "math").map((s) => s.id);
const first = [...reading.slice(0, 5), ...math.slice(0, 5)];
const access = { maxDifficulty: 7, practiceSet: false };
const NOW = Date.parse("2026-12-07T18:00:00Z");
/** A stand-in picker: per skill, never answered first, then nearest level 4, then id. */
const select: Select = (cands) =>
  [...cands].flatMap(([, list]) => {
    const best = [...list].sort(
      (a, b) =>
        Number(!!a.answeredAt) - Number(!!b.answeredAt) ||
        Math.abs(a.difficulty - 4) - Math.abs(b.difficulty - 4) ||
        a.questionId.localeCompare(b.questionId)
    )[0];
    return best ? [{ questionId: best.questionId, skillId: best.skillId }] : [];
  });
const id = (skill: string, level: number, n: number) => `${skill}#${level}#${n}`;
/** Eight ids per skill and level, levels 1 to 7. */
const rows = (skills = first) =>
  skills.flatMap((s) =>
    Array.from({ length: 7 }, (_, l) =>
      Array.from({ length: 8 }, (_, n) => [s, l + 1, id(s, l + 1, n)] as [string, number, string])
    ).flat()
  );
const answer = (over: Record<string, unknown> = {}) => ({
  data: {
    refreshed_at: new Date(NOW - 3_600_000).toISOString(),
    generated_shown_at_fill: false,
    generated_shown_now: false,
    rows: rows(),
    ...over,
  },
  error: null,
});
const bankOf = (ids: Map<string, string[]>) => {
  const items = [...ids].flatMap(([skillId, list]) =>
    list.map((i) => ({
      id: i,
      skillId,
      domainId: "d",
      section: math.includes(skillId) ? "math" : "reading",
      difficulty: Number(i.split("#")[1]),
      family: i,
    }))
  );
  return { items, snapshots: new Map(items.map((i) => [i.id, {} as never])) };
};
let warn: { mock: { calls: unknown[][] } };
beforeEach(() => {
  m.rpc.mockReset();
  m.byIds.mockReset();
  m.byIds.mockImplementation(async (_s, _max, _ps, ids: Map<string, string[]>) => bankOf(ids));
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
const reasonLogged = (reason: string) =>
  expect(warn.mock.calls.some((c) => c[0] === `[daily 10] cache fall-over reason=${reason}`)).toBe(
    true
  );

describe("loadCachedDailyBank", () => {
  it("chooses first: reads only the picker's choice and one spare in each skill, by id", async () => {
    m.rpc.mockResolvedValueOnce(answer());
    const bank = await loadCachedDailyBank(first, access, new Set(), select, "f", NOW);
    expect(m.rpc.mock.calls[0][1]).toMatchObject({
      p_pool: "mastery",
      p_skills: first,
      p_per_level: 8,
    });
    const ids = m.byIds.mock.calls[0][3] as Map<string, string[]>;
    expect([...ids.values()].map((list) => list.length)).toEqual(first.map(() => 2));
    expect(ids.get(first[0])).toEqual([id(first[0], 4, 0), id(first[0], 4, 1)]);
    expect(bank?.items).toHaveLength(first.length * 2);
    expect(warn.mock.calls).toHaveLength(0);
  });

  it("never asks for a level above a core plan's cap, and reads the core pool", async () => {
    m.rpc.mockResolvedValueOnce(answer());
    await loadCachedDailyBank(
      first,
      { maxDifficulty: 6, practiceSet: true },
      new Set(),
      select,
      "f",
      NOW
    );
    expect(m.rpc.mock.calls[0][1].p_pool).toBe("core");
    const ids = m.byIds.mock.calls[0][3] as Map<string, string[]>;
    expect([...ids.values()].flat().every((i) => Number(i.split("#")[1]) <= 6)).toBe(true);
    expect(m.byIds.mock.calls[0].slice(1, 3)).toEqual([6, true]);
  });

  it("never chooses a question the student answered while one is fresh", async () => {
    m.rpc.mockResolvedValueOnce(answer());
    const answered = new Set([id(first[0], 4, 0), id(first[0], 4, 1)]);
    await loadCachedDailyBank(first, access, answered, select, "f", NOW);
    const ids = m.byIds.mock.calls[0][3] as Map<string, string[]>;
    expect(ids.get(first[0])).toEqual([id(first[0], 4, 2), id(first[0], 4, 3)]);
  });

  it.each([
    ["empty", { refreshed_at: null }],
    ["stale", { refreshed_at: new Date(NOW - CACHE_MAX_AGE_MS - 1).toISOString() }],
    ["switch", { generated_shown_now: true }],
  ])("falls over when the fill is %s", async (reason, over) => {
    m.rpc.mockResolvedValueOnce(answer(over));
    expect(await loadCachedDailyBank(first, access, new Set(), select, "f", NOW)).toBeNull();
    reasonLogged(reason);
    expect(m.byIds).not.toHaveBeenCalled();
  });

  it("falls over when a student answered every cached candidate of a skill (a heavy student)", async () => {
    m.rpc.mockResolvedValueOnce(answer());
    const answered = new Set(rows([first[2]]).map(([, , i]) => i));
    expect(await loadCachedDailyBank(first, access, answered, select, "f", NOW)).toBeNull();
    reasonLogged("spent");
  });

  it("falls over when the gate leaves a section under five skills", async () => {
    m.rpc.mockResolvedValueOnce(answer());
    m.byIds.mockImplementationOnce(async (_s, _m, _p, ids: Map<string, string[]>) =>
      bankOf(new Map([...ids].filter(([skill]) => skill !== math[0])))
    );
    expect(await loadCachedDailyBank(first, access, new Set(), select, "f", NOW)).toBeNull();
    reasonLogged("short");
  });

  it("falls over when either read fails", async () => {
    m.rpc.mockResolvedValueOnce({ data: null, error: { message: "no function" } });
    expect(await loadCachedDailyBank(first, access, new Set(), select, "f", NOW)).toBeNull();
    m.rpc.mockResolvedValueOnce(answer());
    m.byIds.mockRejectedValueOnce(new Error("timed out"));
    expect(await loadCachedDailyBank(first, access, new Set(), select, "f", NOW)).toBeNull();
    expect(
      warn.mock.calls.filter((c) => c[0] === "[daily 10] cache fall-over reason=threw")
    ).toHaveLength(2);
  });
});

describe("the cached path's time budget", () => {
  it("falls over when the candidate read is slow, within the budget", async () => {
    vi.useFakeTimers();
    try {
      m.rpc.mockReturnValueOnce(new Promise(() => undefined));
      const read = loadCachedDailyBank(first, access, new Set(), select, "f", NOW);
      await vi.advanceTimersByTimeAsync(CACHE_BUDGET_MS - 1);
      expect(m.signal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(2);
      expect(m.signal?.aborted).toBe(true);
      expect(await read).toBeNull();
      reasonLogged("threw");
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives the chosen-question read the same deadline, the start's end less its reserve when sooner", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    try {
      m.ends = NOW + 1500;
      m.rpc.mockResolvedValueOnce(answer());
      await loadCachedDailyBank(first, access, new Set(), select, "f", NOW);
      expect((m.byIds.mock.calls[0][4] as { deadline: number }).deadline).toBe(NOW + 500);
      m.ends = undefined;
      m.rpc.mockResolvedValueOnce(answer());
      await loadCachedDailyBank(first, access, new Set(), select, "f", NOW);
      expect((m.byIds.mock.calls[1][4] as { deadline: number }).deadline).toBe(
        NOW + CACHE_BUDGET_MS
      );
    } finally {
      m.ends = undefined;
      vi.useRealTimers();
    }
  });

  it("skips the cached path when the start has too little time left", async () => {
    m.ends = Date.now() + 1100;
    try {
      expect(await loadCachedDailyBank(first, access, new Set(), select, "f", NOW)).toBeNull();
      expect(m.rpc).not.toHaveBeenCalled();
      reasonLogged("late");
    } finally {
      m.ends = undefined;
    }
  });
});

describe("candidatesOf and idsToRead", () => {
  it("names a spent skill, and gives each pick a spare from the same skill", () => {
    const rows: [string, number, string][] = [
      ["a", 4, "a1"],
      ["a", 5, "a2"],
      ["b", 4, "b1"],
    ];
    expect(candidatesOf(rows, new Set(["b1"])).spent).toBe("b");
    const { bySkill } = candidatesOf(rows, new Set());
    expect(idsToRead(bySkill, select)).toEqual(
      new Map([
        ["a", ["a1", "a2"]],
        ["b", ["b1"]],
      ])
    );
  });

  it("reads one from each skill the ten passed over too", () => {
    const { bySkill } = candidatesOf(
      [
        ["a", 4, "a1"],
        ["b", 4, "b1"],
      ],
      new Set()
    );
    const one: Select = (cands) => select(cands).slice(0, 1);
    expect(idsToRead(bySkill, one)).toEqual(
      new Map([
        ["a", ["a1"]],
        ["b", ["b1"]],
      ])
    );
  });

  it("carries the student's answer time for the picker", () => {
    const { bySkill } = candidatesOf([["a", 4, "a1"]], new Map([["a1", "2026-12-01T00:00:00Z"]]));
    expect(bySkill.get("a")?.[0].answeredAt).toBe("2026-12-01T00:00:00Z");
  });
});
