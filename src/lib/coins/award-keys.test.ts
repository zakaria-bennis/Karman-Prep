// Day award keys name the student, and a student holding today's row under the old shape is not
// paid again. Who earns and how often is tested through the actions (app/learn/award-actions.test.ts).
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

import { challengeCoinKey, dailyPointKey, firstTryCoinKey, strategyCoinKey } from "./award-keys";
import { bankCoins } from "@/lib/play/server/coins";

const DAY = "2026-12-03";
const earned = { total: 40, lines: [], multiplier: 1 } as unknown as Parameters<
  typeof bankCoins
>[3];

beforeEach(() => store.rows.clear());

it("every day key names the student", () => {
  expect(challengeCoinKey("user_a", DAY).key).toBe(`challenge:${DAY}:user_a`);
  expect(strategyCoinKey("user_a", "ma-03", DAY).key).toBe(`strategy:ma-03:${DAY}:user_a`);
  expect(dailyPointKey("user_a", DAY, "math")).toBe(`daily:${DAY}:math:user_a`);
});

it("a first try's key names the student and the skill in use today", () => {
  expect(firstTryCoinKey("user_a", "m-circles")).toBe("first-try:m-circles:user_a");
  expect(firstTryCoinKey("user_a", "m-radians")).toBe("first-try:m-circles:user_a");
});

describe("bankCoins with rows already stored under the old shape (the day the fix ships)", () => {
  it("their holder is not paid again; another student is", async () => {
    store.rows.set(`student_coin_awards|strategy:ma-03:${DAY}`, {
      table: "student_coin_awards",
      student_id: "user_a",
    });
    const sa = strategyCoinKey("user_a", "ma-03", DAY);
    const sb = strategyCoinKey("user_b", "ma-03", DAY);
    expect(await bankCoins("user_a", sa.key, "strategy", earned, sa.oldKey)).toBe(false);
    expect(await bankCoins("user_b", sb.key, "strategy", earned, sb.oldKey)).toBe(true);
  });
});
