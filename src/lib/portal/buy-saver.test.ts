// A Streak saver is bought once in two weeks, up to three kept: the server's rule, not only the card's.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PASSES, UNSURE } from "@/app/dashboard/student/_portal/rewardsData";
import { daysToNext, settledPasses } from "./pass-wait";

type Kept = { spent: number; owned: string[]; passes: Record<string, number> };
const m = vi.hoisted(() => ({
  row: null as unknown,
  earned: 0,
  /** The database's answer to a charge: as it should be, refused before it is made, or lost. */
  charge: "ok" as "ok" | "down" | "lost" | "lost after" | "beaten",
}));
const kept = () => m.row as Kept;

vi.mock("server-only", () => ({}));
vi.mock("./switch-character", () => ({ characterIsUnlocked: async () => false }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "made_up" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({ clerkId: id, isImpersonating: false }),
  fetchUserRole: async () => "student",
}));
vi.mock("@/lib/supabase/server", () => {
  const same = (a: unknown, b: string) =>
    JSON.stringify(Object.entries(a as object).sort()) ===
    JSON.stringify(Object.entries(JSON.parse(b)).sort());
  return {
    createAdminClient: () => ({
      from: () => ({
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: structuredClone(m.row), error: null }) }),
        }),
        upsert: async () => {
          m.row ??= { spent: 0, owned: [], passes: {} };
          return { error: null };
        },
        // written only when the passes are still the ones that were read, in one step
        update: ({ passes }: Kept) => ({
          eq: () => ({
            eq: (_: string, over: string) => ({
              select: async () => {
                const row = m.row as Kept | null;
                if (!row || !same(row.passes, over)) return { data: [], error: null };
                row.passes = passes;
                return { data: [{}], error: null };
              },
            }),
          }),
        }),
      }),
      rpc: async (_: string, a: { p_price: number; p_pass: string; p_pass_max: number | null }) => {
        if (m.charge === "down") return { data: null, error: { message: "down", code: "57014" } };
        if (m.charge === "lost") return { data: null, error: { message: "lost" } };
        m.row ??= { spent: 0, owned: [], passes: {} };
        const row = m.row as Kept;
        // another tab's purchase takes the coins first
        if (m.charge === "beaten") {
          row.passes = { ...row.passes, "Second chance": 1 };
          row.spent = m.earned;
        }
        const coins = m.earned - row.spent;
        if (coins < a.p_price) return { data: { ok: false, error: "not_enough" }, error: null };
        const held = row.passes[a.p_pass] ?? 0;
        if (a.p_pass_max !== null && held >= a.p_pass_max)
          return { data: { ok: false, error: "max" }, error: null };
        row.passes = { ...row.passes, [a.p_pass]: held + 1 };
        row.spent += a.p_price;
        if (m.charge === "lost after") return { data: null, error: { message: "lost" } };
        return { data: { ok: true, coins: coins - a.p_price, owned: [] }, error: null };
      },
    }),
  };
});

import { actionBuyPass } from "./reward-actions";

const SAVER = "Streak saver";
const buy = (name = SAVER) => actionBuyPass({ name });
const savers = () => kept().passes[SAVER] ?? 0;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // 11:30 pm on December 4 in Chicago
  vi.setSystemTime(new Date("2026-12-05T05:30:00Z"));
  Object.assign(m, { row: null, earned: 1_000_000, charge: "ok" });
});
afterEach(() => void vi.useRealTimers());

describe("buying a Streak saver", () => {
  it("sells one, then says when the next is and takes nothing until then", async () => {
    expect((await buy()).ok).toBe(true);
    const { spent } = kept();
    expect(await buy()).toEqual({ ok: false, error: "You can buy the next one in 2 weeks." });
    vi.setSystemTime(new Date("2026-12-05T06:30:00Z")); // past midnight there
    expect(await buy()).toEqual({ ok: false, error: "You can buy the next one in 13 days." });
    vi.setSystemTime(new Date("2026-12-18T05:30:00Z")); // December 17
    expect(await buy()).toEqual({ ok: false, error: "You can buy the next one tomorrow." });
    expect(savers()).toBe(1);
    expect(kept().spent).toBe(spent);
    vi.setSystemTime(new Date("2026-12-18T06:30:00Z")); // December 18
    expect((await buy()).ok).toBe(true);
    expect(savers()).toBe(2);
  });

  it("sells one to two tabs that buy at once", async () => {
    for (const row of [null, { spent: 0, owned: [], passes: { "Second chance": 2 } }]) {
      m.row = row;
      const both = await Promise.all([buy(), buy()]);
      expect(both.filter((r) => r.ok)).toHaveLength(1);
      expect(savers()).toBe(1);
    }
  });

  it("a used one does not bring the next any sooner", async () => {
    await buy();
    kept().passes[SAVER] = 0;
    expect((await buy()).ok).toBe(false);
  });

  it("a refusal starts no wait", async () => {
    m.earned = 0;
    expect(await buy()).toMatchObject({ ok: false, error: "Not enough coins yet." });
    m.earned = 1_000_000;
    m.charge = "down";
    expect((await buy()).ok).toBe(false);
    m.charge = "ok";
    expect((await buy()).ok).toBe(true);
    expect(savers()).toBe(1);
  });

  it("a refusal starts no wait when another tab's purchase took the coins in between", async () => {
    m.charge = "beaten";
    expect(await buy()).toMatchObject({ ok: false, error: "Not enough coins yet." });
    expect(kept().passes).toEqual({ "Second chance": 1 });
    m.charge = "ok";
    m.earned *= 2;
    expect((await buy()).ok).toBe(true);
    expect(savers()).toBe(1);
  });

  it("an answer lost on its way: the wait stands when it was bought, and ends when it was not", async () => {
    m.charge = "lost after";
    expect(await buy()).toMatchObject({ unsure: true, error: UNSURE });
    vi.setSystemTime(Date.now() + 5 * 60_000);
    m.charge = "ok";
    expect((await buy()).ok).toBe(false);
    expect(savers()).toBe(1);

    m.row = null;
    m.charge = "lost";
    expect(await buy()).toMatchObject({ unsure: true });
    m.charge = "ok";
    vi.setSystemTime(Date.now() + 5 * 60_000);
    expect((await buy()).ok).toBe(true);
    expect(savers()).toBe(1);
  });

  it("one bought before purchases were dated does not hold up the next, and three is the most", async () => {
    m.row = { spent: 10, owned: [], passes: { [SAVER]: 2 } };
    expect((await buy()).ok).toBe(true);
    vi.setSystemTime(Date.now() + 20 * 86_400_000);
    expect((await buy()).ok).toBe(false);
    expect(savers()).toBe(3);
    // the refusal at three left no new wait behind
    expect(
      daysToNext(SAVER, 14, settledPasses(kept().passes, kept().spent, Date.now()), Date.now())
    ).toBe(0);
  });

  it("the passes with no wait of their own are still sold one after another", async () => {
    const free = PASSES.find((p) => !p.everyDays)!;
    expect((await buy(free.name)).ok).toBe(true);
    expect((await buy(free.name)).ok).toBe(true);
    expect(Object.keys(kept().passes)).toEqual([free.name]);
  });
});
