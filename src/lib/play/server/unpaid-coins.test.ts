// A run whose challenge multiplier could not be read keeps its coins unpaid; the next portal load
// (or finished run) banks them once at the multiplier of the day the run finished (data audit
// review, 2026-12-05). In-memory database, with one table made to fail. Synthetic students only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  failing: null as null | { table: string; code: string },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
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

import { bankRunCoins, currentMultiplierRead } from "./coins";
import { payUnpaidRunCoins } from "./unpaid-coins";

const ME = "synthetic_unpaid_a";
const RUN = "00000000-0000-4000-8000-0000000000a1";
const DAY_N = "2026-12-04";
const NEXT = new Date("2026-12-05T15:00:00Z");
// x1 lines as the run earned them (20 a right answer stand-in, plus finishing)
const base = { total: 50, lines: [{ label: "Right answers", coins: 50 }], multiplier: 1 };

/** Challenge answers: five right days ending on day N (x2.0 on day N), none on day N+1. */
function challengeDays() {
  return ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", DAY_N].flatMap((day) =>
    ["reading", "math"].map((subject) => ({
      student_id: ME,
      day,
      subject,
      is_correct: true,
      question_id: `invented-${day}-${subject}`,
      student_answer: "A",
    }))
  );
}

/** A run that finished on day N with its multiplier unread, saved as finishRun saves it. */
async function finishedUnpaid() {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  t.failing = { table: "student_streak_saves", code: "XX000" };
  const coins = await bankRunCoins(ME, `run:${RUN}`, "skill-set", base, null, DAY_N);
  t.failing = null;
  quiet.mockRestore();
  t.tables.quiz_runs.push({
    id: RUN,
    student_id: ME,
    kind: "practice-set",
    completed_at: `${DAY_N}T20:00:00Z`,
    result: {
      right: 3,
      total: 4,
      play: { mode: "set", answers: [], coins: { ...coins, multiplier: 1, walletBefore: 0 } },
    },
  });
  return coins;
}

const awards = () => (t.tables.student_coin_awards ?? []) as { award_key: string; coins: number }[];
const savedCoins = () =>
  (t.tables.quiz_runs[0].result as { play: { coins: Record<string, unknown> } }).play.coins;

beforeEach(() => {
  t.tables = memorySupabase({
    daily_challenge_answers: challengeDays(),
    student_streak_saves: [],
    student_coin_awards: [],
    quiz_runs: [],
  }).tables;
  t.failing = null;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NEXT);
});

describe("a run's coins kept unpaid when its multiplier could not be read", () => {
  it("banks nothing when the read fails, and the run's key stays free", async () => {
    const coins = await finishedUnpaid();
    expect(coins).toMatchObject({ total: 0, lines: [], unpaid: { day: DAY_N } });
    expect(awards()).toEqual([]);
  });

  it("the next load banks the full award once, at day N's multiplier, and clears it", async () => {
    await finishedUnpaid();
    // five right challenge days up to day N: x2.0, so the 50 earned at x1 pays 100
    expect(await payUnpaidRunCoins(ME)).toBe(100);
    expect(awards()).toEqual([expect.objectContaining({ award_key: `run:${RUN}`, coins: 100 })]);
    expect(savedCoins()).toMatchObject({ total: 100, multiplier: 2 });
    expect(savedCoins().unpaid).toBeUndefined();
  });

  it("two loads bank it once", async () => {
    await finishedUnpaid();
    const [a, b] = await Promise.all([payUnpaidRunCoins(ME), payUnpaidRunCoins(ME)]);
    expect(a + b).toBe(100);
    expect(await payUnpaidRunCoins(ME)).toBe(0);
    expect(awards()).toHaveLength(1);
  });

  it("a run finished on day N and banked on day N+1 uses day N's multiplier, not today's", async () => {
    await finishedUnpaid();
    // two days later the streak has lapsed: the multiplier now is x1, day N's was x2.0
    vi.setSystemTime(new Date("2026-12-07T09:00:00Z"));
    expect(await currentMultiplierRead(ME)).toBe(1);
    expect(await payUnpaidRunCoins(ME)).toBe(100);
    expect(awards()[0].coins).toBe(100);
  });

  it("still unreadable: nothing banked, kept for the next try", async () => {
    await finishedUnpaid();
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = { table: "daily_challenge_answers", code: "XX000" };
    expect(await payUnpaidRunCoins(ME)).toBe(0);
    t.failing = null;
    quiet.mockRestore();
    expect(awards()).toEqual([]);
    expect(savedCoins().unpaid).toBeDefined();
    expect(await payUnpaidRunCoins(ME)).toBe(100);
  });
});
