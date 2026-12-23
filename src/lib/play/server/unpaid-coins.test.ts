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

import { currentMultiplierRead, runCoinsOf, runMultiplier } from "./coins";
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
  const { shown: coins, bank } = runCoinsOf(`run:${RUN}`, "skill-set", base, null, DAY_N);
  expect(bank).toBeNull();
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
  (
    t.tables.quiz_runs.find((r) => r.id === RUN)!.result as {
      play: { coins: Record<string, unknown> };
    }
  ).play.coins;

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

  it("keeps a Second chance line saved since, beside the paid lines", async () => {
    await finishedUnpaid();
    // a Second chance banked its own key and wrote its line into the result after the scan read it
    const coins = savedCoins() as { lines: { label: string; coins: number }[]; total: number };
    coins.lines = [{ label: "Second chance level up", coins: 40 }];
    coins.total = 40;
    expect(await payUnpaidRunCoins(ME)).toBe(100);
    expect(savedCoins()).toMatchObject({
      total: 140,
      lines: [
        { label: "Right answers", coins: 50 },
        { label: "Multiplier ×2.00", coins: 50 },
        { label: "Second chance level up", coins: 40 },
      ],
    });
  });

  it("looks back 14 days only", async () => {
    await finishedUnpaid();
    vi.setSystemTime(new Date("2026-12-20T09:00:00Z"));
    expect(await payUnpaidRunCoins(ME)).toBe(0);
    expect(awards()).toEqual([]);
  });

  it("a Second chance on an unpaid run pays at day N's multiplier, or not at all while unread", async () => {
    const coins = await finishedUnpaid();
    const unpaid = { ...coins, multiplier: 1, walletBefore: 0 };
    expect(await runMultiplier(ME, unpaid)).toBe(2);
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = { table: "student_streak_saves", code: "XX000" };
    expect(await runMultiplier(ME, unpaid)).toBeNull();
    quiet.mockRestore();
    // a paid run: the multiplier it banked at, nothing read
    expect(
      await runMultiplier(ME, { total: 30, lines: [], multiplier: 1.5, walletBefore: 0 })
    ).toBe(1.5);
  });

  it("a Daily 10's streak kept unpaid is worked out for its own day when paid", async () => {
    // Daily 10s on the two days before day N, day N itself, and one after it
    for (const day of ["2026-12-02", "2026-12-03", DAY_N, "2026-12-05"])
      t.tables.quiz_runs.push({
        id: `invented-ten-${day}`,
        student_id: ME,
        kind: "daily-ten",
        run_key: `daily-ten:${day}`,
        started_at: `${day}T10:00:00Z`,
        completed_at: `${day}T10:10:00Z`,
        result: { right: 10, total: 10 },
      });
    await finishedUnpaid();
    const row = t.tables.quiz_runs.find((r) => r.id === RUN)!;
    (
      row.result as { play: { coins: { unpaid: Record<string, unknown> } } }
    ).play.coins.unpaid.streakDay = DAY_N;
    // the one streak: the Challenge kept the two days before those, so it is 5 days on day N (10
    // coins), with the 50 earned: 60 at x2.0. The day after it adds nothing
    expect(await payUnpaidRunCoins(ME)).toBe(120);
    expect(savedCoins().lines).toContainEqual({ label: "5-day streak", coins: 10 });
    expect(savedCoins().unpaid).toBeUndefined();
  });
});
