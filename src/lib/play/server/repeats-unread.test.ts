// The repeat rule pays less for a question answered before. When those earlier answers could not be
// read, the run used to be paid in full, as if every question were new (reliability A8). Its coins now
// wait unpaid and are worked out once the read works. In-memory database. Synthetic ids only.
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
  // every skill at the top level, so a right answer pays 5 before the repeat rule
  loadLevels72: async () => ({
    levels: { get: () => 3 },
    stored: new Map(),
    ok: true,
  }),
  saveLevels72: async () => undefined,
}));
vi.mock("./pool72", () => ({ pool72: vi.fn(), skills72Of: vi.fn(async () => new Map()) }));

import { answeredBefore } from "./answered-before";
import { strategyDaysBanked } from "./coins";
import { planPlay } from "./plan-play";
import { payUnpaidRunCoins } from "./unpaid-coins";

const ME = "synthetic_repeat_a";
const RUN = "00000000-0000-4000-8000-0000000000e1";
const OLD = "00000000-0000-4000-8000-0000000000e0";
const LATER = "00000000-0000-4000-8000-0000000000e2";
const run = {
  id: RUN,
  studentId: ME,
  kind: "practice-set",
  runKey: "endless:x",
  scope: "math",
  form: { play: { mode: "review" }, sections: [] },
} as never;
const answered = (questionId: string, ordinal: number) => ({
  ordinal,
  sectionKey: "main",
  questionId,
  skillId: "invented-skill",
  difficulty: 2,
  studentAnswer: "A",
  isCorrect: true,
  usedHint: false,
  seconds: 30,
  answeredAt: "2026-12-05T10:00:00Z",
  levelBefore: null,
  levelAfter: null,
});
// four questions, all answered once before
const QS = ["q1", "q2", "q3", "q4"];
const responses = QS.map(answered) as never;
const base = { right: 4, total: 4, sections: [], skills: [], tokens: 0 };
const awards = () => (t.tables.student_coin_awards ?? []) as { coins: number }[];

const earlier = (runId: string, at: string) =>
  QS.map((q) => ({ id: `${runId}-${q}`, run_id: runId, question_id: q, answered_at: at }));

beforeEach(() => {
  t.tables = memorySupabase({
    quiz_runs: [{ id: OLD, student_id: ME, completed_at: "2026-12-01T10:00:00Z" }],
    quiz_run_responses: earlier(OLD, "2026-12-01T10:00:00Z"),
    student_coin_awards: [],
  }).tables;
  t.failing = null;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T10:05:00Z"));
});

/** The run finished while the earlier answers could not be read. */
async function finishUnread() {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  t.failing = "quiz_run_responses";
  const planned = await planPlay(run, responses, base as never);
  t.failing = null;
  quiet.mockRestore();
  return planned!;
}

describe("a repeat whose earlier answers could not be read", () => {
  it("unread is null, never none", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = "quiz_run_responses";
    expect(await answeredBefore(ME, RUN, QS, true)).toBeNull();
    t.failing = "student_coin_awards";
    expect(await strategyDaysBanked(ME, "rw-main-idea")).toBeNull();
    quiet.mockRestore();
    t.failing = null;
    expect((await answeredBefore(ME, RUN, QS, true))?.get("q1")).toBe(1);
  });

  it("read: the four repeats pay half (10, not 20), and finishing pays 10", async () => {
    const planned = await planPlay(run, responses, base as never);
    expect(planned?.play.coins.lines).toEqual([
      { label: "Right answers", coins: 10 },
      { label: "Finished", coins: 10 },
    ]);
  });

  it("unread: nothing is banked at the full amount", async () => {
    const planned = await finishUnread();
    expect(planned.writes.coins).toBeNull();
    expect(planned.play.coins).toMatchObject({ total: 0, lines: [] });
    expect(planned.play.coins.unpaid?.lines).toEqual([{ label: "Finished", coins: 10 }]);
  });

  it("the next load pays the repeats at half, once, not counting answers given since", async () => {
    const planned = await finishUnread();
    t.tables.quiz_runs.push(
      {
        id: RUN,
        student_id: ME,
        completed_at: "2026-12-05T10:05:00Z",
        result: { ...base, play: planned.play },
      },
      { id: LATER, student_id: ME, completed_at: "2026-12-05T11:00:00Z" }
    );
    // the same four again after this run: they shrink that later run's pay, not this one's
    t.tables.quiz_run_responses.push(...earlier(LATER, "2026-12-05T11:00:00Z"));
    expect(await payUnpaidRunCoins(ME)).toBe(20);
    expect(await payUnpaidRunCoins(ME)).toBe(0);
    expect(awards()).toHaveLength(1);
    const coins = (
      t.tables.quiz_runs.find((r) => r.id === RUN)!.result as {
        play: { coins: { total: number; unpaid?: unknown } };
      }
    ).play.coins;
    expect(coins).toMatchObject({ total: 20 });
    expect(coins.unpaid).toBeUndefined();
  });
});
