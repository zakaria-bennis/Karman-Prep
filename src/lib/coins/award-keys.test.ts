// Day awards name the student: two students on the same day are both paid, one student twice is
// paid once, and a student holding today's row under the old shape is not paid again.
import { beforeEach, describe, expect, it, vi } from "vitest";

// Both award tables as one store: award_key is the primary key, writes ignore duplicates.
const store = vi.hoisted(() => ({
  rows: new Map<string, { table: string; student_id: string }>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/portal/rewards", () => ({
  earnedOf: vi.fn(),
  loadAwards: vi.fn(),
  loadOldBoxes: vi.fn(),
  loadRewardRow: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const filters: Record<string, string> = {};
      const read = {
        eq: (column: string, value: string) => ((filters[column] = value), read),
        maybeSingle: async () => {
          const row = store.rows.get(`${table}|${filters.award_key}`);
          const hit = row && row.student_id === filters.student_id;
          return { data: hit ? { award_key: filters.award_key } : null, error: null };
        },
      };
      return {
        select: () => read,
        upsert: (row: { award_key: string; student_id: string }, opts: { onConflict: string }) => {
          expect(opts.onConflict).toBe("award_key");
          const id = `${table}|${row.award_key}`;
          const fresh = !store.rows.has(id);
          if (fresh) store.rows.set(id, { table, student_id: row.student_id });
          return { select: async () => ({ data: fresh ? [row] : [], error: null }) };
        },
      };
    },
  }),
}));

import { challengeCoinKey, dailyPointKey, strategyCoinKey } from "./award-keys";
import { bankCoins } from "@/lib/play/server/coins";
import { awardForAnswer } from "@/lib/quiz/points";

const DAY = "2026-12-03";
const earned = { total: 40, lines: [], multiplier: 1 } as unknown as Parameters<
  typeof bankCoins
>[3];
const daily = (clerkId: string) =>
  awardForAnswer({
    ...dailyPointKey(clerkId, DAY, "math"),
    clerkId,
    correct: true,
    difficulty: 6,
    skillId: null,
  });

beforeEach(() => store.rows.clear());

describe("two students on the same day are both paid", () => {
  it("the challenge's coins", async () => {
    expect(
      await bankCoins("user_a", challengeCoinKey("user_a", DAY).key, "challenge", earned)
    ).toBe(true);
    expect(
      await bankCoins("user_b", challengeCoinKey("user_b", DAY).key, "challenge", earned)
    ).toBe(true);
  });
  it("a strategy quiz's coins for the same skill", async () => {
    for (const who of ["user_a", "user_b"]) {
      const { key, oldKey } = strategyCoinKey(who, "ma-03", DAY);
      expect(await bankCoins(who, key, "strategy", earned, oldKey)).toBe(true);
    }
  });
  it("the daily question's points", async () => {
    expect(await daily("user_a")).toBe(15);
    expect(await daily("user_b")).toBe(15);
  });
});

describe("one student twice is paid once", () => {
  it("challenge, strategy and daily points", async () => {
    const c = challengeCoinKey("user_a", DAY).key;
    expect(await bankCoins("user_a", c, "challenge", earned)).toBe(true);
    expect(await bankCoins("user_a", c, "challenge", earned)).toBe(false);
    const s = strategyCoinKey("user_a", "ma-03", DAY);
    expect(await bankCoins("user_a", s.key, "strategy", earned, s.oldKey)).toBe(true);
    expect(await bankCoins("user_a", s.key, "strategy", earned, s.oldKey)).toBe(false);
    expect(await daily("user_a")).toBe(15);
    expect(await daily("user_a")).toBe(0);
  });
});

describe("rows already stored under the old shape (the day the fix ships)", () => {
  it("their holder is not paid again; another student is", async () => {
    store.rows.set(`student_coin_awards|strategy:ma-03:${DAY}`, {
      table: "student_coin_awards",
      student_id: "user_a",
    });
    store.rows.set(`student_point_awards|daily:${DAY}:math`, {
      table: "student_point_awards",
      student_id: "user_a",
    });
    const sa = strategyCoinKey("user_a", "ma-03", DAY);
    const sb = strategyCoinKey("user_b", "ma-03", DAY);
    expect(await bankCoins("user_a", sa.key, "strategy", earned, sa.oldKey)).toBe(false);
    expect(await bankCoins("user_b", sb.key, "strategy", earned, sb.oldKey)).toBe(true);
    expect(await daily("user_a")).toBe(0);
    expect(await daily("user_b")).toBe(15);
  });
});
