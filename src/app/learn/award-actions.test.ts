// The strategy quiz, through its real action against an in-memory database: who may earn, how often, and
// from what. Synthetic students only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  who: null as string | null,
  roles: {} as Record<string, string>,
  tables: {} as Record<string, Record<string, unknown>[]>,
  /** The count of earlier strategy days fails. */
  daysUnread: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () => {
      const client = mem(t.tables).client;
      const down = { count: null, data: null, error: { message: "down" } };
      return {
        ...client,
        from: (table: string) => {
          const query = client.from(table);
          if (!t.daysUnread) return query;
          const like = (_c: string, _v: unknown) => Promise.resolve(down) as never;
          return Object.assign(query, { like });
        },
      };
    },
  };
});
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: t.who }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  fetchUserRole: async (id: string) => t.roles[id] ?? null,
}));
// a two-question strategy quiz: A then B
vi.mock("@/lib/lessons", () => ({
  STRATEGY_QUIZ_MAX: 5,
  strategyQuizFor: async () => [
    { text: "one", choices: ["a", "b", "c", "d"], right: 0, why: "", subject: "reading" },
    { text: "two", choices: ["a", "b", "c", "d"], right: 1, why: "", subject: "reading" },
  ],
}));

import { actionFinishStrategy } from "./play-actions";

/** The students, each with the lesson opened unless said otherwise. */
const opened = (lessons = ["synthetic_a", "synthetic_b"]) =>
  memorySupabase({
    users: ["synthetic_a", "synthetic_b"].map((id) => ({ id: `row_${id}`, clerk_id: id })),
    lesson_progress: lessons.map((id) => ({
      user_id: `row_${id}`,
      lesson_id: "rw-main-idea",
      parts: [],
    })),
  }).tables;
const coins = () => (t.tables.student_coin_awards ?? []) as { student_id: string; coins: number }[];
const strategy = async (answers: (string | null)[], ask?: string) => {
  const r = await actionFinishStrategy({ skillId: "rw-main-idea", answers, ask });
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

beforeEach(() => {
  t.tables = opened();
  t.roles = { synthetic_a: "student", synthetic_b: "student", synthetic_parent: "parent" };
  t.who = "synthetic_a";
  t.daysUnread = false;
});

describe("the strategy quiz's coins", () => {
  it("are graded on the server from the chosen letters", async () => {
    const all = await strategy(["A", "B"]);
    t.tables = opened();
    const none = await strategy(["B", "A"]);
    expect(all.coins).toBeGreaterThan(none.coins);
  });
  it("pay once the lesson has been opened, not before", async () => {
    t.tables = opened([]);
    expect(await strategy(["A", "B"])).toMatchObject({ coins: 0, lines: [] });
    expect(coins()).toEqual([]);
    t.tables = opened();
    expect((await strategy(["A", "B"])).coins).toBeGreaterThan(0);
  });
  it("the earlier days unread: nothing now, and taking it again pays (reliability A8)", async () => {
    t.daysUnread = true;
    expect((await strategy(["A", "B"])).coins).toBe(0);
    expect(coins()).toEqual([]);
    t.daysUnread = false;
    expect((await strategy(["A", "B"])).coins).toBeGreaterThan(0);
  });
  it("a quiz that does not match the lesson pays nothing", async () => {
    await expect(
      actionFinishStrategy({ skillId: "rw-main-idea", answers: ["A"] })
    ).resolves.toMatchObject({
      ok: false,
    });
    expect(coins()).toEqual([]);
  });
  it("go by the Central day, as the streak does", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const paidAt = async (time: string) => {
        vi.setSystemTime(new Date(time));
        return (await strategy(["A", "B"])).coins > 0;
      };
      // 5:50 PM and 6:10 PM on December 14, either side of midnight UTC: one day
      expect(await paidAt("2026-12-14T23:50:00Z")).toBe(true);
      expect(await paidAt("2026-12-15T00:10:00Z")).toBe(false);
      // 5 PM on December 15, the same UTC date: a new day
      expect(await paidAt("2026-12-15T23:00:00Z")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
  it("once a skill a day per student, and two students are both paid", async () => {
    expect((await strategy(["A", "B"])).coins).toBeGreaterThan(0);
    expect((await strategy(["A", "B"])).coins).toBe(0);
    t.who = "synthetic_b";
    expect((await strategy(["A", "B"])).coins).toBeGreaterThan(0);
    expect(
      coins()
        .map((c) => c.student_id)
        .sort()
    ).toEqual(["synthetic_a", "synthetic_b"]);
  });
  it("asked for again because the answer was lost: the same coins shown, banked once", async () => {
    const ask = "00000000-0000-4000-8000-00000000000a";
    const lost = await strategy(["A", "B"], ask);
    expect(lost.coins).toBeGreaterThan(0);
    // the wallet holds them by now, and the ending still counts up from what it was before them
    expect(await strategy(["A", "B"], ask)).toEqual(lost);
    expect(coins()).toHaveLength(1);
    // the quiz taken a second time that day is another finish: nothing more
    const second = await strategy(["A", "B"], "00000000-0000-4000-8000-00000000000b");
    expect(second).toMatchObject({ coins: 0, lines: [] });
    expect(coins()).toHaveLength(1);
  });
  it("the same quiz on a later day is a repeat and pays less", async () => {
    const first = await strategy(["A", "B"]);
    // yesterday's award for the same skill, as if banked then
    const row = (t.tables.student_coin_awards as Record<string, unknown>[])[0];
    row.award_key = `strategy:rw-main-idea:2000-01-01:synthetic_a`;
    const again = await strategy(["A", "B"]);
    expect(again.coins).toBeGreaterThan(0);
    expect(again.coins).toBeLessThan(first.coins);
  });
  it("a parent cannot bank them", async () => {
    t.who = "synthetic_parent";
    await expect(
      actionFinishStrategy({ skillId: "rw-main-idea", answers: ["A", "B"] })
    ).resolves.toMatchObject({
      ok: false,
    });
  });
});
