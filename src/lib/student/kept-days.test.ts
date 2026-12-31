// The days that count for the one streak (founder, 2026-12-23): any finished task, or a day saved. Pure, then
// read from an in-memory database. Synthetic ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  /** A table's own failure. */
  failing: {} as Record<string, { code: string; message: string }>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const failed = (error: unknown): unknown =>
    new Proxy(
      {},
      {
        get: (_o, k) =>
          k === "then"
            ? (ok: (v: unknown) => unknown) => Promise.resolve({ data: null, error }).then(ok)
            : () => failed(error),
      }
    );
  return {
    createAdminClient: () => {
      const { client } = memorySupabase(t.tables);
      return {
        ...client,
        from: (table: string) => (t.failing[table] ? failed(t.failing[table]) : client.from(table)),
      };
    },
  };
});

const { keptDaysOf, keptDaysRead } = await import("./kept-days");

const none = { runs: [], challenges: [], times: [], plan: [], saved: [] };
const run = (day: string, scope: string | null, over: object = {}) => ({
  kind: "practice-set",
  run_key: `practice-set:${scope}:x`,
  scope,
  completed_at: `${day}T18:00:00Z`,
  total: 8,
  ...over,
});

describe("the days that count", () => {
  it("counts each kind of finished task, once a day", () => {
    const days = keptDaysOf({
      runs: [
        run("2026-12-01", "m-percentages"),
        run("2026-12-01", "m-circles"),
        run("2026-12-02", "review:log", { total: 6 }),
        run("2026-12-03", "review-set:s1", { total: 10 }),
        run("2026-12-04", "trial:skill:m-circles", { kind: "time-trial" }),
        run("2026-12-05", null, { kind: "diagnostic", total: 20 }),
      ],
      challenges: [{ day: "2026-12-06" }, { day: "2026-12-06" }],
      // an exam and a lesson
      times: ["2026-12-07T18:00:00Z", "2026-12-08T18:00:00Z", null],
      plan: [
        { day: "2026-12-09", tasks: [{ type: "cards", done: true }] },
        { day: "2026-12-10", tasks: [{ type: "lesson", done: true }, { type: "set" }] },
      ],
      saved: [{ day: "2026-12-11" }],
    });
    expect(days).toEqual(
      Array.from({ length: 11 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`)
    );
  });

  it("does not count half a Challenge, Endless mode, a tiny review, or a task still open", () => {
    expect(
      keptDaysOf({
        ...none,
        runs: [
          run("2026-12-01", "endless:section:math", { total: 40 }),
          run("2026-12-02", "review:log", { total: 1 }),
          run("2026-12-03", "trial:skill:m-circles", { kind: "time-trial", total: 0 }),
          // handed in blank, or with fewer than five answered: every question is kept as asked
          run("2026-12-07", "trial:skill:m-circles", {
            kind: "time-trial",
            total: 15,
            trial: { answered: 0 },
          }),
          run("2026-12-08", "math", { kind: "time-trial", total: 22, trial: { answered: 4 } }),
          run("2026-12-09", "review:log", { total: 10, answered: 0 }),
        ],
        challenges: [{ day: "2026-12-04" }],
        // a set's own done is never written on the plan: only its run says it was finished
        plan: [
          { day: "2026-12-05", tasks: [{ type: "lesson" }, { type: "set", done: true }] },
          { day: "2026-12-06", tasks: null },
        ],
      })
    ).toEqual([]);
  });

  it("counts a time trial from half its questions answered, and one from before that rule as it was", () => {
    const trial = (day: string, answered: number, counted?: boolean) =>
      run(day, "math", { kind: "time-trial", total: 22, trial: { answered, counted } });
    const runs = [
      trial("2026-12-01", 10),
      trial("2026-12-30", 10, false),
      trial("2026-12-31", 11, true),
    ];
    expect(keptDaysOf({ ...none, runs })).toEqual(["2026-12-01", "2026-12-31"]);
  });

  it("counts a lesson finished past midnight on the day it was finished, not its list's", () => {
    const late = { type: "lesson", done: true, doneOn: "2026-12-10" };
    expect(keptDaysOf({ ...none, plan: [{ day: "2026-12-09", tasks: [late] }] })).toEqual([
      "2026-12-10",
    ]);
  });

  it("dates by the Central day, and a Daily 10 by its own day", () => {
    expect(
      keptDaysOf({
        ...none,
        runs: [
          run("2026-12-02", "m-circles", { completed_at: "2026-12-02T04:00:00Z" }),
          run("2026-12-04", "2026-12-03", {
            kind: "daily-ten",
            run_key: "daily-ten:2026-12-03",
            completed_at: "2026-12-04T06:20:00Z",
            total: 10,
          }),
        ],
      })
    ).toEqual(["2026-12-01", "2026-12-03"]);
  });
});

describe("reading them", () => {
  const ME = "synthetic_kept_a";
  beforeEach(() => {
    t.failing = {};
    t.tables = {
      users: [
        { id: "u1", clerk_id: ME },
        { id: "u2", clerk_id: "synthetic_kept_b" },
      ],
      quiz_runs: [
        {
          id: "r1",
          student_id: ME,
          kind: "practice-set",
          run_key: "practice-set:k:x",
          scope: "k",
          completed_at: "2026-12-01T18:00:00Z",
          result: { total: 8 },
        },
        ...[7, 3].map((total, i) => ({
          id: `v${i}`,
          student_id: ME,
          kind: "practice-set",
          run_key: "practice-set:review:log:x",
          scope: "review:log",
          completed_at: `2026-12-1${i}T18:00:00Z`,
          result: { total },
        })),
        ...[0, 9].map((answered, i) => ({
          id: `t${i}`,
          student_id: ME,
          kind: "time-trial",
          run_key: `time-trial:math:${i}`,
          scope: "math",
          completed_at: `2026-12-2${i}T18:00:00Z`,
          result: { total: 22, trial: { answered } },
        })),
        { id: "r2", student_id: ME, kind: "daily-ten", run_key: "daily-ten:2026-12-02", scope: "" },
      ],
      lesson_progress: [
        { user_id: "u1", done_at: "2026-12-03T18:00:00Z" },
        { user_id: "u2", done_at: "2026-12-04T18:00:00Z" },
      ],
      study_plan_days: [
        { user_id: "u1", day: "2026-12-05", tasks: [{ type: "cards", done: true }] },
        { user_id: "u2", day: "2026-12-06", tasks: [{ type: "cards", done: true }] },
      ],
      student_streak_saves: [{ student_id: ME, day: "2026-12-07" }],
    };
  });

  it("reads the student's own, finished only", async () => {
    expect(await keptDaysRead(ME)).toEqual([
      "2026-12-01",
      "2026-12-03",
      "2026-12-05",
      "2026-12-07",
      // a review of seven, never the one of three
      "2026-12-10",
      // a time trial with nine answered, never the blank one
      "2026-12-21",
    ]);
  });

  it("counts an exam for the day it ended, not the day it was opened again and scored", async () => {
    const exam = (id: string, completed_at: string, endedAt?: string) => ({
      id,
      student_id: ME,
      completed_at,
      plan: { modules: [{}, {}, {}, endedAt ? { endedAt } : {}] },
    });
    t.tables = {
      exam_sittings: [
        // its time ran out on Saturday with the page closed; opened again on Monday
        exam("e1", "2026-12-14T18:00:00Z", "2026-12-12T18:00:00Z"),
        exam("e2", "2026-12-16T18:00:00Z"),
      ],
    };
    expect(await keptDaysRead(ME)).toEqual(["2026-12-12", "2026-12-16"]);
  });

  it("takes a table that is not there yet as empty, and any other failure as unread", async () => {
    t.failing = { study_plan_days: { code: "42P01", message: "no such table" } };
    expect(await keptDaysRead(ME)).toEqual([
      "2026-12-01",
      "2026-12-03",
      "2026-12-07",
      "2026-12-10",
      "2026-12-21",
    ]);
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    t.failing = { study_plan_days: { code: "XX000", message: "down" } };
    expect(await keptDaysRead(ME)).toBeNull();
    t.failing = { quiz_runs: { code: "XX000", message: "down" } };
    expect(await keptDaysRead(ME)).toBeNull();
    quiet.mockRestore();
  });
});

describe("the student's own midnight (G34)", () => {
  const Pacific = "America/Los_Angeles";
  // half past ten at night in Los Angeles is half past midnight, the next day, in Central
  const LATE = "2026-12-11T06:30:00Z";

  it("counts a task for the day it was where the student is", () => {
    const work = {
      ...none,
      runs: [run("2026-12-10", "m-circles", { completed_at: LATE })],
      plan: [{ day: "2026-12-11", tasks: [{ type: "cards", done: true, doneAt: LATE }] }],
    };
    expect(keptDaysOf({ ...work, zone: () => Pacific })).toEqual(["2026-12-10"]);
    expect(keptDaysOf(work)).toEqual(["2026-12-11"]);
  });

  it("counts the Challenge for the student's day, though it is the next one's in Central", () => {
    const challenges = [
      { day: "2026-12-11", answered_at: "2026-12-11T06:20:00Z" },
      { day: "2026-12-11", answered_at: LATE },
    ];
    expect(keptDaysOf({ ...none, challenges, zone: () => Pacific })).toEqual(["2026-12-10"]);
    // handed in after its own day had ended: still that challenge's day
    const late = challenges.map((c) => ({ ...c, answered_at: "2026-12-12T06:10:00Z" }));
    expect(keptDaysOf({ ...none, challenges: late, zone: () => Pacific })).toEqual(["2026-12-11"]);
  });

  it("reads the zone kept with the account", async () => {
    t.failing = {};
    t.tables = {
      users: [{ id: "u", clerk_id: "synthetic_own_day", time_zone: Pacific }],
      quiz_runs: [
        {
          id: "r",
          student_id: "synthetic_own_day",
          ...run("2026-12-10", "m-circles", { completed_at: LATE }),
          result: { total: 8 },
        },
      ],
    };
    expect(await keptDaysRead("synthetic_own_day")).toEqual(["2026-12-10"]);
  });
});
