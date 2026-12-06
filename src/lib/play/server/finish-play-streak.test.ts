// A Daily 10 whose streak could not be read when it finished shows no streak and banks nothing: its
// coins wait unpaid with the day, so the streak line is worked out and paid later, never a 1-day
// streak for good (coin follow-ups, 2026-12-05). In-memory database. Synthetic ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  failing: null as null | string,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  const failed = (): unknown =>
    new Proxy(
      {},
      {
        get: (_o, k) =>
          k === "then"
            ? (ok: (v: unknown) => unknown) =>
                Promise.resolve({ data: null, error: { code: "XX000", message: "down" } }).then(ok)
            : () => failed(),
      }
    );
  return {
    createAdminClient: () => {
      const client = mem(t.tables).client;
      return {
        ...client,
        from: (table: string) => (t.failing === table ? failed() : client.from(table)),
      };
    },
  };
});
vi.mock("./levels72", () => ({
  loadLevels72: async () => ({ levels: new Map(), stored: new Map(), ok: true }),
  saveLevels72: async () => undefined,
}));
vi.mock("./pool72", () => ({ pool72: vi.fn(), skills72Of: vi.fn(async () => new Map()) }));
vi.mock("./coins", async (actual) => ({
  ...(await actual<typeof import("./coins")>()),
  currentMultiplierRead: async () => 1,
}));

import { dailyTenDaysRead } from "@/lib/assembler/run-store";
import { planPlay } from "./plan-play";

const ME = "synthetic_streak_a";
const DAY = "2026-12-05";
const run = {
  id: "00000000-0000-4000-8000-0000000000d1",
  studentId: ME,
  kind: "daily-ten",
  runKey: `daily-ten:${DAY}`,
  scope: DAY,
  form: { play: { mode: "daily" }, sections: [] },
} as never;
const responses = [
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
    answeredAt: `${DAY}T10:00:00Z`,
    levelBefore: null,
    levelAfter: null,
  },
] as never;
const base = { right: 1, total: 1, sections: [], skills: [], tokens: 0 };
const awards = () => (t.tables.student_coin_awards ?? []) as { coins: number }[];

beforeEach(() => {
  t.tables = memorySupabase({ quiz_runs: [], student_coin_awards: [] }).tables;
  t.failing = null;
});

describe("the Daily 10 streak on a finish", () => {
  it("the Daily 10 days unread: null, not none", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = "quiz_runs";
    expect(await dailyTenDaysRead(ME)).toBeNull();
    quiet.mockRestore();
    t.failing = null;
    expect(await dailyTenDaysRead(ME)).toEqual([]);
  });

  it("unread when it finished: no streak shown, nothing banked, the coins kept with the day", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const planned = await planPlay(run, responses, base as never);
    quiet.mockRestore();
    const out = planned?.play;
    expect(out?.streak).toBeUndefined();
    expect(out?.coins.total).toBe(0);
    expect(out?.coins.unpaid).toMatchObject({ streakDay: DAY });
    expect(planned?.writes.coins).toBeNull();
    expect(awards()).toEqual([]);
  });

  it("read: the streak line is to be banked (by the request that claims the run), nothing kept", async () => {
    const planned = await planPlay(run, responses, { ...base, streak: 4 } as never);
    const out = planned?.play;
    expect(out?.streak?.days).toBe(4);
    expect(out?.coins.lines).toContainEqual({ label: "4-day streak", coins: 8 });
    expect(out?.coins.unpaid).toBeUndefined();
    expect(planned?.writes.coins).toMatchObject({ key: `run:${(run as { id: string }).id}` });
    // planning writes nothing
    expect(awards()).toEqual([]);
  });
});
