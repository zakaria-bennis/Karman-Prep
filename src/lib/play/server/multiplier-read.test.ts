// The challenge multiplier sets coins banked once under a one-time key, so a failed read banks
// nothing, never a smaller award for good (data audit review, 2026-12-05). In-memory database, with
// one table made to fail. Synthetic students only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  failing: null as null | { table: string; code: string },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  // a query on the failing table answers with an error, whatever is chained on it
  const failed = (code: string): unknown =>
    new Proxy(
      {},
      {
        get: (_o, k) =>
          k === "then"
            ? (ok: (v: unknown) => unknown) =>
                Promise.resolve({ data: null, error: { code, message: "down" } }).then(ok)
            : () => failed(code),
      }
    );
  return {
    createAdminClient: () => {
      const client = mem(t.tables).client;
      return {
        ...client,
        from: (table: string) =>
          t.failing?.table === table ? failed(t.failing.code) : client.from(table),
      };
    },
  };
});

import { currentMultiplierRead, runCoinsOf } from "./coins";

const ME = "synthetic_mult_a";
const earned = { total: 30, lines: [{ label: "Skill set", coins: 30 }], multiplier: 1 };

beforeEach(() => {
  t.tables = memorySupabase({ daily_challenge_answers: [], student_streak_saves: [] }).tables;
  t.failing = null;
});

describe("the multiplier for coins that bank once", () => {
  it("reads x1 for a student with no challenge days", async () => {
    expect(await currentMultiplierRead(ME)).toBe(1);
  });

  it("is null when the Streak saver days cannot be read", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = { table: "student_streak_saves", code: "XX000" };
    expect(await currentMultiplierRead(ME)).toBeNull();
    quiet.mockRestore();
  });

  it("is null when the challenge days cannot be read", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = { table: "daily_challenge_answers", code: "XX000" };
    expect(await currentMultiplierRead(ME)).toBeNull();
    quiet.mockRestore();
  });

  it("a saver table not there yet is no saver days, not a failure", async () => {
    t.failing = { table: "student_streak_saves", code: "42P01" };
    expect(await currentMultiplierRead(ME)).toBe(1);
  });

  it("banks nothing with the multiplier unread and keeps the coins unpaid; read, banks once by key", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(runCoinsOf("run:r1", "skill-set", earned, null, "2026-12-05")).toEqual({
      shown: {
        total: 0,
        lines: [],
        unpaid: { day: "2026-12-05", source: "skill-set", lines: earned.lines },
      },
      bank: null,
    });
    quiet.mockRestore();
    // it writes nothing itself: the request that claims the run banks it (finish-claim.ts)
    expect(runCoinsOf("run:r1", "skill-set", earned, 1, "2026-12-05")).toEqual({
      shown: { total: 30, lines: earned.lines },
      bank: { key: "run:r1", source: "skill-set", earned, day: "2026-12-05" },
    });
    expect(t.tables.student_coin_awards ?? []).toEqual([]);
  });
});
