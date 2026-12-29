// A Second chance on a run whose coins are still unpaid, with the multiplier still unreadable: its
// level-up coins wait as unpaid under their own key and are paid later at the run's day's
// multiplier, never dropped (coin follow-ups, 2026-12-05). The pass is spent and the run marked by
// one database function (portal_spend_second_chance), modelled here as one synchronous step, as the
// row lock makes it; its real-Postgres concurrency check is scripts/dev/second-chance-pg-check.sh.
// In-memory database, one table made to fail. Synthetic students and invented ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  failing: null as null | string,
  run: null as unknown,
  responses: [] as unknown[],
  // run once, just before the next write of a run's result lands (to play out a race)
  hook: null as null | (() => Promise<unknown>),
  // Second chance passes held, and how many were spent
  passes: 1,
  spent: 0,
  // the skill's level saved now, whether the level read works, and the level rows saved
  level: 1,
  // the level the portal shows (its sub-skills can put it above the saved row); null: the saved one
  shown: null as null | number,
  levelsOk: true,
  saved72: [] as unknown[],
  owned: 0,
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
  type Chain = Record<string, (...a: unknown[]) => unknown>;
  // a query on quiz_runs, sent only when awaited: a write of `result` runs the hook first
  const deferred = (client: { from(t: string): unknown }, table: string): unknown => {
    const calls: [string, unknown[]][] = [];
    const chain: unknown = new Proxy(
      {},
      {
        get: (_o, k) =>
          k === "then"
            ? (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) =>
                (async () => {
                  const writes = calls.some(
                    ([m, a]) => m === "update" && !!(a[0] as { result?: unknown })?.result
                  );
                  const hook = writes ? t.hook : null;
                  if (hook) {
                    t.hook = null;
                    await hook();
                  }
                  let q = client.from(table) as Chain;
                  for (const [m, a] of calls) q = q[m](...a) as Chain;
                  return q;
                })().then(ok, bad)
            : (...a: unknown[]) => (calls.push([String(k), a]), chain),
      }
    );
    return chain;
  };
  return {
    createAdminClient: () => {
      const client = mem(t.tables, {
        rpc: {
          // as the migration's function: the run's row locked, the pass spent and the question
          // marked in one step, or nothing changed
          portal_spend_second_chance: ({ p_student, p_run, p_question }) => {
            const row = t.tables.quiz_runs.find(
              (r) => r.id === p_run && r.student_id === p_student
            );
            const form = row?.form as { play?: { mode?: string; rescued?: string } } | undefined;
            if (!row || form?.play?.mode !== "set") return "missing";
            if (form.play.rescued === p_question) return "already";
            if (form.play.rescued) return "other";
            if (t.passes < 1) return "none";
            t.passes--;
            t.spent++;
            row.form = { ...form, play: { ...form.play, rescued: p_question } };
            return "spent";
          },
        },
      }).client;
      return {
        ...client,
        from: (table: string) =>
          t.failing === table
            ? failed()
            : table === "quiz_runs"
              ? deferred(client, table)
              : client.from(table),
      };
    },
  };
});
vi.mock("@/lib/assembler/run-store", async (actual) => ({
  ...(await actual<typeof import("@/lib/assembler/run-store")>()),
  // the run as the database holds it now (its form and result), so a retry reads what was saved
  getOwnedRun: async (id: string) => {
    t.owned++;
    const row = t.tables.quiz_runs.find((r) => r.id === id);
    if (!row) return null;
    return {
      ...(t.run as object),
      id,
      completedAt: row.completed_at,
      form: row.form,
      result: row.result,
    };
  },
  loadResponses: async () => t.responses,
}));
vi.mock("@/lib/assembler/run-view", async (actual) => ({
  ...(await actual<typeof import("@/lib/assembler/run-view")>()),
  buildView: () => ({}),
}));
vi.mock("./levels72", () => ({
  loadLevels72: async () => ({
    levels: new Map([["m-circles", t.levelsOk ? (t.shown ?? t.level) : 0]]),
    stored: t.levelsOk ? new Map([["m-circles", { level: t.level, sets: 4 }]]) : new Map(),
    ok: t.levelsOk,
  }),
  saveLevels72: async (_c: string, rows: unknown[]) => void t.saved72.push(...rows),
}));

import { spendSecondChance } from "./second-chance";
import { payUnpaidRunCoins } from "./unpaid-coins";

const ME = "synthetic_second_chance_a";
const RUN = "00000000-0000-4000-8000-0000000000c1";
const DAY_N = "2026-12-04";

/** Five right challenge days up to day N: x2.0 on day N. */
const challenge = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", DAY_N].flatMap((day) =>
  ["reading", "math"].map((subject) => ({
    student_id: ME,
    day,
    subject,
    is_correct: true,
    question_id: `invented-${day}-${subject}`,
    student_answer: "A",
  }))
);

/** A full set: right but for the third answer and the last three. */
const ASKED = [1, 2, 3, 4, 5, 6, 7, 8];
const right = (n: number) => n !== 3 && n < 6;
const response = (n: number, ok: boolean) => ({
  ordinal: n,
  sectionKey: "main",
  questionId: `invented-q${n}`,
  skillId: "invented-skill",
  difficulty: 2,
  studentAnswer: "A",
  isCorrect: ok,
  usedHint: false,
  seconds: 30,
  answeredAt: `${DAY_N}T19:00:00Z`,
  levelBefore: null,
  levelAfter: null,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T15:00:00Z"));
  const result = {
    right: 4,
    total: 8,
    play: {
      mode: "set",
      answers: ASKED.map((n) => ({
        questionId: `invented-q${n}`,
        skill: "Circles",
        ok: right(n),
        seconds: 30,
      })),
      level: { skillId: "m-circles", skill: "Circles", from: 1, to: 1 },
      coins: {
        total: 0,
        lines: [],
        multiplier: 1,
        walletBefore: 0,
        unpaid: { day: DAY_N, source: "skill-set", lines: [{ label: "Right answers", coins: 50 }] },
      },
    },
  };
  const form = { play: { mode: "set", skillId: "m-circles" }, sections: [] };
  t.tables = memorySupabase({
    daily_challenge_answers: challenge,
    student_streak_saves: [],
    student_coin_awards: [],
    quiz_runs: [
      {
        id: RUN,
        student_id: ME,
        kind: "practice-set",
        completed_at: `${DAY_N}T20:00:00Z`,
        form,
        result,
      },
    ],
  }).tables;
  t.run = {
    id: RUN,
    studentId: ME,
    kind: "practice-set",
    runKey: "invented",
    scope: "set72:m-circles",
    form,
    snapshots: [],
    sequence: [],
    startedAt: `${DAY_N}T19:00:00Z`,
    completedAt: `${DAY_N}T20:00:00Z`,
    result,
  };
  // the third answer missed: the Second chance puts it right, a run of five, Learning to Understanding
  t.responses = ASKED.map((n) => response(n, right(n)));
  t.failing = null;
  t.hook = null;
  t.passes = 1;
  t.spent = 0;
  t.level = 1;
  t.shown = null;
  t.levelsOk = true;
  t.saved72 = [];
  t.owned = 0;
});

const awards = () => (t.tables.student_coin_awards ?? []) as { award_key: string; coins: number }[];
type Saved = {
  play: {
    coins: Record<string, unknown> & { lines: { label: string; coins: number }[] };
    answers: { questionId: string; rescued?: boolean }[];
    level: { to: number };
    rescued?: string;
  };
};
const row = (id = RUN) => t.tables.quiz_runs.find((r) => r.id === id)!;
const saved = (id = RUN) => row(id).result as Saved;
const formRescued = () => (row().form as { play: { rescued?: string } }).play.rescued;
const coins = (id = RUN) => saved(id).play.coins;
const rescued = () => saved().play.answers.find((a) => a.questionId === "invented-q3")?.rescued;
const labels = () => coins().lines.map((l) => l.label);

describe("a set of fewer than 8, a Free plan's last questions", () => {
  it("takes no Second chance: there is no level for one to win back", async () => {
    row().form = { ...(row().form as object), adaptive: { size: 5 } };
    await expect(spendSecondChance(ME, RUN, "invented-q3")).rejects.toThrow(
      "No second chance here"
    );
    expect(t.spent).toBe(0);
  });
});

describe("a Second chance on an unpaid run", () => {
  it("with the multiplier still unread: kept unpaid under its own key, then paid at day N's", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = "student_streak_saves";
    await spendSecondChance(ME, RUN, "invented-q3");
    // nothing banked, nothing dropped: the level up waits beside the run's own coins
    expect(awards()).toEqual([]);
    expect(coins().unpaid).toMatchObject({
      lines: [{ label: "Right answers", coins: 50 }],
      secondChance: [expect.objectContaining({ label: "Level up" })],
    });
    expect(await payUnpaidRunCoins(ME)).toBe(0);
    expect(awards()).toEqual([]);
    t.failing = null;
    quiet.mockRestore();

    const paid = await payUnpaidRunCoins(ME);
    const keys = awards()
      .map((a) => a.award_key)
      .sort();
    expect(keys).toEqual([`run:${RUN}`, `run:${RUN}:second-chance`]);
    const run = awards().find((a) => a.award_key === `run:${RUN}`)!;
    const chance = awards().find((a) => a.award_key === `run:${RUN}:second-chance`)!;
    // both at x2.0, day N's multiplier: 50 x2, and one level up (60) x2
    expect(run.coins).toBe(100);
    expect(chance.coins).toBe(120);
    expect(paid).toBe(220);
    expect(coins().unpaid).toBeUndefined();
    expect(coins()).toMatchObject({ total: paid, multiplier: 2 });
    expect((coins().lines as { label: string }[]).map((l) => l.label)).toContain(
      "Second chance level up"
    );
    // a later load pays nothing more
    expect(await payUnpaidRunCoins(ME)).toBe(0);
    expect(awards()).toHaveLength(2);
  });

  it("with the multiplier readable: banked at once under its own key at day N's multiplier", async () => {
    await spendSecondChance(ME, RUN, "invented-q3");
    expect(awards().map((a) => a.award_key)).toEqual([`run:${RUN}:second-chance`]);
    expect(coins().unpaid).toMatchObject({ lines: [{ label: "Right answers", coins: 50 }] });
    expect((coins().unpaid as { secondChance?: unknown }).secondChance).toBeUndefined();
  });

  it("a failed write with the multiplier readable: no line shown, kept as unpaid, paid later", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = "student_coin_awards";
    await spendSecondChance(ME, RUN, "invented-q3");
    t.failing = null;
    quiet.mockRestore();
    expect(awards()).toEqual([]);
    expect(labels()).not.toContain("Second chance level up");
    expect(coins().unpaid).toMatchObject({
      day: DAY_N,
      secondChance: [{ label: "Level up", coins: 60 }],
    });
    expect(rescued()).toBe(true);
    expect(await payUnpaidRunCoins(ME)).toBe(220);
    expect(labels()).toContain("Second chance level up");
    expect(coins().unpaid).toBeUndefined();
  });

  it("race: a load pays and re-reads, then a Second chance lands before its write", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // the load's clear is about to be written when the Second chance (multiplier unread) lands
    t.hook = async () => {
      t.failing = "student_streak_saves";
      await spendSecondChance(ME, RUN, "invented-q3");
      t.failing = null;
    };
    expect(await payUnpaidRunCoins(ME)).toBe(100);
    quiet.mockRestore();
    // the load wrote again from a fresh read: the Second chance's part, answer and level are kept
    expect(coins().unpaid).toMatchObject({ lines: [], secondChance: [{ coins: 60 }] });
    expect(rescued()).toBe(true);
    expect(saved().play.level.to).toBe(2);
    expect(labels()).toEqual(["Right answers", "Multiplier ×2.00"]);
    // and the next load pays it
    expect(await payUnpaidRunCoins(ME)).toBe(120);
    expect(coins().unpaid).toBeUndefined();
    expect(coins().total).toBe(220);
    expect(
      awards()
        .map((a) => a.coins)
        .sort()
    ).toEqual([100, 120]);
  });

  it("race, the other order: a Second chance re-reads, then a load pays before its write", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = "student_streak_saves";
    // the Second chance's write is about to land when a load (multiplier readable again) pays
    t.hook = async () => {
      t.failing = null;
      expect(await payUnpaidRunCoins(ME)).toBe(100);
    };
    await spendSecondChance(ME, RUN, "invented-q3");
    quiet.mockRestore();
    // the load paid the run and, the pass paid already, finished the Second chance (banked at x2.0);
    // the Second chance's own write read again and added nothing over it
    expect(labels()).toEqual(["Right answers", "Multiplier ×2.00", "Second chance level up"]);
    expect(coins().total).toBe(220);
    expect(coins().unpaid).toBeUndefined();
    expect(rescued()).toBe(true);
    expect(saved().play.level.to).toBe(2);
    expect(
      awards()
        .map((a) => a.coins)
        .sort()
    ).toEqual([100, 120]);
    expect(await payUnpaidRunCoins(ME)).toBe(0);
  });

  it("one run's clear fails: the other runs are still paid, and the next load clears it", async () => {
    const RUN2 = "00000000-0000-4000-8000-0000000000c2";
    t.tables.quiz_runs.push({ ...row(), id: RUN2, result: structuredClone(row().result) });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // the first clear written fails (its coins are banked already: the key holds them)
    t.hook = async () => {
      throw new Error("the database is down");
    };
    await payUnpaidRunCoins(ME);
    quiet.mockRestore();
    expect(
      awards()
        .map((a) => a.award_key)
        .sort()
    ).toEqual([`run:${RUN}`, `run:${RUN2}`]);
    expect(coins(RUN).unpaid).toBeDefined();
    expect(coins(RUN2).unpaid).toBeUndefined();
    expect(coins(RUN2).total).toBe(100);
    // the next load finds its key held: nothing paid twice, the run cleared
    expect(await payUnpaidRunCoins(ME)).toBe(0);
    expect(coins(RUN).unpaid).toBeUndefined();
    expect(coins(RUN).total).toBe(100);
    expect(awards()).toHaveLength(2);
  });
});

describe("paying for a Second chance", () => {
  const tap = () => spendSecondChance(ME, RUN, "invented-q3");

  it("no pass, ten requests at once: none rescues, nothing spent", async () => {
    t.passes = 0;
    const out = await Promise.allSettled(Array.from({ length: 10 }, tap));
    expect(out.every((o) => o.status === "rejected")).toBe(true);
    expect(
      out
        .map((o) => (o as PromiseRejectedResult).reason.message)
        .every((m) => m === "No second chances left")
    ).toBe(true);
    expect(t.spent).toBe(0);
    expect(formRescued()).toBeUndefined();
    expect(rescued()).toBeUndefined();
    expect(saved().play.level.to).toBe(1);
    expect(awards()).toEqual([]);
  });

  it("one pass, ten requests at once: one pass spent, one line, the coins added once", async () => {
    const out = await Promise.allSettled(Array.from({ length: 10 }, tap));
    expect(out.every((o) => o.status === "fulfilled")).toBe(true);
    expect(t.spent).toBe(1);
    expect(t.passes).toBe(0);
    expect(labels().filter((l) => l === "Second chance level up")).toHaveLength(1);
    expect(coins().total).toBe(120);
    expect(awards().map((a) => a.award_key)).toEqual([`run:${RUN}:second-chance`]);
    expect(formRescued()).toBe("invented-q3");
    expect(saved().play.rescued).toBe("invented-q3");
  });

  it("a double tap that lands while the first is writing: it spends nothing, adds nothing", async () => {
    // the first request paid; its result write is about to land when the second runs through
    t.hook = tap;
    await tap();
    expect(t.spent).toBe(1);
    expect(labels().filter((l) => l === "Second chance level up")).toHaveLength(1);
    expect(coins().total).toBe(120);
    expect(awards()).toHaveLength(1);
  });

  it("a different question after a rescue: refused, nothing spent", async () => {
    t.responses = [1, 2, 3, 4, 5].map((n) => response(n, n !== 3 && n !== 4));
    t.passes = 2;
    await tap();
    await expect(spendSecondChance(ME, RUN, "invented-q4")).rejects.toThrow(
      "No second chance here"
    );
    expect(t.spent).toBe(1);
    expect(formRescued()).toBe("invented-q3");
  });

  it("two questions at once: the database lets one through, the other is refused", async () => {
    t.responses = [1, 2, 3, 4, 5].map((n) => response(n, n !== 3 && n !== 4));
    t.passes = 2;
    const out = await Promise.allSettled([tap(), spendSecondChance(ME, RUN, "invented-q4")]);
    expect(out.map((o) => o.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((out.find((o) => o.status === "rejected") as PromiseRejectedResult).reason.message).toBe(
      "No second chance here"
    );
    expect(t.spent).toBe(1);
    expect(t.passes).toBe(1);
  });

  it("no pass: refused, nothing marked, and it works once one is bought", async () => {
    t.passes = 0;
    await expect(tap()).rejects.toThrow("No second chances left");
    expect(formRescued()).toBeUndefined();
    t.passes = 1;
    await tap();
    expect(t.spent).toBe(1);
    expect(rescued()).toBe(true);
  });

  it("paid, then the result write fails: a retry on the same question finishes it for free", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = "student_streak_saves";
    t.hook = async () => {
      throw new Error("the database is down");
    };
    await expect(tap()).rejects.toThrow();
    // paid and marked; the result does not show it yet
    expect(t.spent).toBe(1);
    expect(formRescued()).toBe("invented-q3");
    expect(rescued()).toBeUndefined();
    expect(saved().play.rescued).toBeUndefined();
    await tap();
    expect(t.spent).toBe(1);
    expect(rescued()).toBe(true);
    expect(saved().play.level.to).toBe(2);
    expect(coins().unpaid).toMatchObject({ secondChance: [{ coins: 60 }] });
    t.failing = null;
    quiet.mockRestore();
    expect(await payUnpaidRunCoins(ME)).toBe(220);
  });

  it("paid, then the result write fails and the student leaves: their next load finishes it", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.hook = async () => {
      throw new Error("the database is down");
    };
    await expect(tap()).rejects.toThrow();
    quiet.mockRestore();
    expect(rescued()).toBeUndefined();
    // the load finishes the Second chance (banked at x2.0) beside paying the run's own coins
    expect(await payUnpaidRunCoins(ME)).toBe(100);
    expect(rescued()).toBe(true);
    expect(saved().play.level.to).toBe(2);
    expect(saved().play.rescued).toBe("invented-q3");
    expect(labels().filter((l) => l === "Second chance level up")).toHaveLength(1);
    expect(
      awards()
        .map((a) => a.award_key)
        .sort()
    ).toEqual([`run:${RUN}`, `run:${RUN}:second-chance`]);
    expect(awards().find((a) => a.award_key === `run:${RUN}:second-chance`)!.coins).toBe(120);
    expect(t.spent).toBe(1);
    // a later load adds nothing
    const before = structuredClone(saved());
    expect(await payUnpaidRunCoins(ME)).toBe(0);
    expect(saved()).toEqual(before);
  });

  it("paid mid-set, and the set finished without it: the next load puts it in", async () => {
    const result = row().result;
    row().completed_at = null;
    row().result = null;
    await tap();
    // not finished: only the mark, no result written
    expect(t.spent).toBe(1);
    expect(formRescued()).toBe("invented-q3");
    expect(row().result).toBeNull();
    // the finish read the form just before the mark landed
    row().completed_at = `${DAY_N}T20:00:00Z`;
    row().result = result;
    expect(await payUnpaidRunCoins(ME)).toBe(100);
    expect(rescued()).toBe(true);
    expect(saved().play.level.to).toBe(2);
    expect(saved().play.rescued).toBe("invented-q3");
  });

  it("an answer put right before the mark existed gets the mark alone: no coins, no level again", async () => {
    const form = row().form as { play: Record<string, unknown> };
    row().form = { ...form, play: { ...form.play, rescued: "invented-q3" } };
    const r = saved();
    r.play.answers = r.play.answers.map((a) =>
      a.questionId === "invented-q3" ? { ...a, rescued: true } : a
    );
    r.play.level.to = 2;
    expect(await payUnpaidRunCoins(ME)).toBe(100);
    expect(saved().play.rescued).toBe("invented-q3");
    expect(saved().play.level.to).toBe(2);
    expect(awards().map((a) => a.award_key)).toEqual([`run:${RUN}`]);
    expect(labels()).not.toContain("Second chance level up");
  });
});

describe("a Second chance and the skill's level now (finish once, 2026-12-05)", () => {
  const tap = () => spendSecondChance(ME, RUN, "invented-q3");

  it("puts the level up from the level saved now, keeping the set count", async () => {
    await tap();
    expect(t.saved72).toEqual([{ skillId: "m-circles", level: 2, sets: 4, atRisk: false }]);
    expect(saved().play.level.to).toBe(2);
  });

  it("never lowers it: later sets took the skill to 3, so nothing is saved and no level-up is paid", async () => {
    // run A went 1 to 1; a Second chance on it now would make it 2, but the skill is at 3 already
    t.level = 3;
    await tap();
    expect(t.saved72).toEqual([]);
    expect(awards()).toEqual([]);
    expect(labels()).not.toContain("Second chance level up");
    expect((coins().unpaid as { secondChance?: unknown }).secondChance).toBeUndefined();
    // the run's own record still shows the answer put right and where the run would have gone
    expect(rescued()).toBe(true);
    expect(saved().play.level.to).toBe(2);
    expect(saved().play.rescued).toBe("invented-q3");
    expect(t.spent).toBe(1);
  });

  it("the levels cannot be read: nothing is saved, and a retry finishes it at no cost", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.levelsOk = false;
    await expect(tap()).rejects.toThrow("Skill levels could not be loaded");
    // paid and marked; no level, no set count reset to 1, no coins, the result untouched
    expect(formRescued()).toBe("invented-q3");
    expect(t.saved72).toEqual([]);
    expect(awards()).toEqual([]);
    expect(rescued()).toBeUndefined();
    t.levelsOk = true;
    await tap();
    quiet.mockRestore();
    expect(t.spent).toBe(1);
    expect(t.saved72).toEqual([{ skillId: "m-circles", level: 2, sets: 4, atRisk: false }]);
    expect(rescued()).toBe(true);
  });

  it("compares with the saved row, not the level shown: a row at 1 shown as 3 is put up to 2", async () => {
    t.shown = 3;
    await tap();
    expect(t.saved72).toEqual([{ skillId: "m-circles", level: 2, sets: 4, atRisk: false }]);
    expect(labels()).toContain("Second chance level up");
  });

  it("a retry after a first try saved the level and banked its coins: the line is shown, nothing twice", async () => {
    // the first try saved level 2 and banked the coins, then stopped before the result
    t.level = 2;
    t.tables.student_coin_awards.push({
      student_id: ME,
      award_key: `run:${RUN}:second-chance`,
      source: "skill-set",
      coins: 25,
    });
    await tap();
    expect(t.saved72).toEqual([]);
    expect(awards()).toHaveLength(1);
    expect(labels()).toContain("Second chance level up");
    expect(saved().play.rescued).toBe("invented-q3");
  });

  it("a load does not read again a paid rescue it can never finish (a run with no skill)", async () => {
    const form = row().form as { play: Record<string, unknown> };
    const { skillId: _gone, ...play } = form.play;
    row().form = { ...form, play: { ...play, rescued: "invented-q3" } };
    await payUnpaidRunCoins(ME);
    expect(t.owned).toBe(0);
    expect(saved().play.rescued).toBeUndefined();
  });
});
