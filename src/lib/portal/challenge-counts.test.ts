import { describe, expect, it } from "vitest";
import { countsOf, longestRight, longestRow, NO_COUNTS } from "./challenge-counts";

// What the characters' challenges count. Invented rows.
const run = { id: "x", scope: null, completed_at: "2026-12-07T20:00:00Z" };
const daily = (day: string, right: number | null = 7, total: number | null = 10) => ({
  ...run,
  kind: "daily-ten",
  run_key: `daily-ten:${day}`,
  right,
  total,
});
const row = (sessionId: string, marks: string) =>
  [...marks].map((m, ordinal) => ({
    sessionId,
    ordinal,
    correct: m === "r",
    questionId: `q${ordinal}`,
  }));
const practice = (id: string, scope: string) => ({
  ...run,
  id,
  scope,
  kind: "practice-set",
  run_key: id,
  right: null,
  total: null,
});

describe("the characters' challenges", () => {
  it("count nothing for a new student", () => {
    expect(countsOf([], [], 0)).toEqual(NO_COUNTS);
  });

  it("Maple: Daily 10s in a row, over the end of a month and the change of clocks, with no gap filled", () => {
    expect(longestRow(["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02"])).toBe(4);
    expect(longestRow(["2026-12-05", "2026-12-01", "2026-12-02", "2026-12-04", "2026-12-04"])).toBe(
      2
    );
    const week = [1, 2, 3, 4, 5, 6, 7].map((d) => daily(`2026-12-0${d}`));
    expect(countsOf(week, [], 0).dailyRow).toBe(7);
    expect(countsOf(week.slice(1), [], 0).dailyRow).toBe(6);
  });

  it("Sable: only a whole ten, all right", () => {
    const runs = [
      daily("2026-12-01", 9),
      daily("2026-12-02", 6, 6),
      daily("2026-12-03", null, null),
    ];
    expect(countsOf(runs, [], 0).perfect).toBe(0);
    expect(countsOf([...runs, daily("2026-12-04", 10)], [], 0).perfect).toBe(1);
  });

  it("Clover: time trials with something in them", () => {
    const trial = (total: number | null) => ({
      ...run,
      kind: "time-trial",
      run_key: "x",
      right: total,
      total,
    });
    expect(countsOf([trial(22), trial(5), trial(4), trial(0), trial(null)], [], 0).trials).toBe(2);
    // every question asked is kept, answered or not: the round says how many were
    const round = (answered: number) => ({ ...trial(22), trial: { answered } });
    expect(countsOf([round(22), round(5), round(4), round(0)], [], 0).trials).toBe(2);
  });

  it("Pebble: right answers in a row, inside one run, in the order they were given", () => {
    expect(longestRight([...row("a", "rrrwrr"), ...row("b", "rrrr")])).toBe(4);
    // the end of one run and the start of the next are not one row
    expect(longestRight([...row("a", "wrrr"), ...row("b", "rrrw")])).toBe(3);
    expect(longestRight([...row("a", "rrwrrr")].reverse())).toBe(3);
  });

  it("Pebble and Cinder: only the answers of their own kind of run, a run still open too", () => {
    const runs = [
      { ...practice("e", "endless:math"), completed_at: null },
      practice("r1", "review:log"),
      practice("r2", "review:exam:4"),
      practice("s", "set72:m-percentages"),
    ];
    const answers = [
      ...row("e", "rrw"),
      ...row("r1", "rw"),
      ...row("r2", "wwr"),
      ...row("s", "rrrrrr"),
    ];
    // q0 and q1 were looked back at twice, and count once
    expect(countsOf(runs, answers, 0)).toMatchObject({ endlessRow: 2, lookedBack: 3 });
  });

  it("a Daily 10 or a time trial left open counts for nothing", () => {
    const open = { ...daily("2026-12-01", 10), completed_at: null };
    expect(countsOf([open, { ...open, kind: "time-trial" }], [], 0)).toEqual(NO_COUNTS);
  });
});
