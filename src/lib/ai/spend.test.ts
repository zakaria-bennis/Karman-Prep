import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({}) }));
import { noteSpend, withinCap } from "./ledger";
import { AI_JOBS, modelFor } from "./host";
import { costOf, dailyCap, hearCost, sayCost } from "./spend";

describe("what a call costs", () => {
  it("is each kind of token at its own price, in millionths of a dollar", () => {
    // 1,000 read, 2,000 read back, 500 written out by Sonnet: 0.2 + 0.02 + 0.5 cents
    expect(costOf("claude-sonnet-5-6", { input: 1000, cached: 2000, output: 500 })).toBe(7200);
    expect(costOf("deepseek-flash", { input: 1000, output: 500 })).toBe(900);
  });
  it("has a price of its own for every model the site asks with no setting", () => {
    const t = { input: 1000, output: 1000 };
    for (const job of AI_JOBS)
      expect(costOf(modelFor({}, job), t)).toBeLessThan(costOf("someone-new", t));
  });
  it("counts an unknown model as the dearest", () => {
    const t = { input: 10, output: 10 };
    expect(costOf("someone-new", t)).toBe(costOf("claude-opus-5-6", t));
  });
  it("is counted for the voice by the minute heard and the letter said", () => {
    expect([hearCost(30), sayCost(500)]).toEqual([257, 15_000]);
  });
  it("stops at $20 a day until AI_DAILY_CAP says otherwise", () => {
    expect(dailyCap({})).toBe(20_000_000);
    expect(dailyCap({ AI_DAILY_CAP: "2.5" })).toBe(2_500_000);
    expect(dailyCap({ AI_DAILY_CAP: "0" })).toBe(0);
    for (const odd of ["lots", "-1", " "]) expect(dailyCap({ AI_DAILY_CAP: odd })).toBe(20_000_000);
  });
});

describe("the day's record", () => {
  const NOW = Date.parse("2026-12-24T18:00:00Z");
  const day = (data: unknown, error: unknown = null) => {
    const eq = vi.fn(async () => ({ data, error }));
    return { eq, db: () => ({ from: () => ({ select: () => ({ eq }) }) }) as never };
  };
  beforeEach(() => {
    vi.stubEnv("AI_DAILY_CAP", "1");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllEnvs());

  it("has room below the cap, across every part, and none at it", async () => {
    const some = day([{ micros: 400_000 }, { micros: 599_999 }]);
    expect(await withinCap(some.db, NOW)).toBe(true);
    expect(some.eq).toHaveBeenCalledWith("day", "2026-12-24");
    expect(await withinCap(day([{ micros: 400_000 }, { micros: 600_000 }]).db, NOW)).toBe(false);
  });
  it("has no room when it cannot be read", async () => {
    expect(await withinCap(day(null, { message: "down" }).db, NOW)).toBe(false);
  });
  it("adds a call, and never breaks the answer when it could not", async () => {
    const rpc = vi.fn(async () => ({ error: { message: "down" } }));
    const db = () => ({ rpc }) as unknown as SupabaseClient;
    await noteSpend(
      "tutor",
      "claude-sonnet-5-6",
      { input: 10, written: 5, cached: 2, output: 3 },
      false,
      db,
      NOW
    );
    expect(rpc).toHaveBeenCalledWith("add_ai_spend", {
      p_day: "2026-12-24",
      p_job: "tutor",
      p_model: "claude-sonnet-5-6",
      p_failed: 1,
      p_tokens_in: 15,
      p_tokens_cached: 2,
      p_tokens_out: 3,
      p_micros: 63,
    });
    await noteSpend("tutor", "deepseek-flash", { input: 1000, output: 100 }, "blank", db, NOW);
    expect(rpc).toHaveBeenLastCalledWith(
      "add_ai_spend",
      // counted apart by the model's name, at the model's own price
      expect.objectContaining({ p_model: "deepseek-flash blank", p_failed: 1, p_micros: 420 })
    );
    await noteSpend("voice", "whisper", { input: 0, output: 0 }, true, db, NOW, hearCost(60));
    expect(rpc).toHaveBeenLastCalledWith(
      "add_ai_spend",
      expect.objectContaining({ p_job: "voice", p_micros: 513 })
    );
  });
});
