import { describe, expect, it } from "vitest";
import { answerCoins, coinsFor, COIN_STAND_INS } from "@/lib/coins/earn";
import { multiplierOn } from "@/lib/coins/multiplier";
import {
  aimed,
  bestRun,
  dailyMoves,
  setAnswersOf,
  setMove,
  standingCounts,
  standingOf,
} from "./mastery";
import type { Level72 } from "./types";

const oks = (pattern: string) => [...pattern].map((c) => ({ ok: c === "1" }));

describe("skill set mastery (3, 4, 5, 6 right in a row)", () => {
  it("counts the longest run, a rescued miss counting as right", () => {
    expect(bestRun(oks("11011100"))).toBe(3);
    expect(bestRun([{ ok: true }, { ok: false, rescued: true }, { ok: true }])).toBe(3);
    expect(bestRun([{ ok: true, hint: true }, { ok: true }])).toBe(1);
  });
  it("moves up one level when the run reaches the next mark", () => {
    expect(setMove(0, oks("11100000"), true).to).toBe(1);
    expect(setMove(1, oks("11100000"), true).to).toBe(1);
    expect(setMove(1, oks("01111000"), true).to).toBe(2);
    expect(setMove(2, oks("11110111"), true).to).toBe(2);
    expect(setMove(2, oks("01111100"), true).to).toBe(3);
    expect(setMove(3, oks("11111011"), true).to).toBe(3);
    expect(setMove(3, oks("01111110"), true).to).toBe(4);
    expect(setMove(4, oks("11111111"), true).to).toBe(4);
  });
  it("reads saved answers with their hint, so a hinted answer breaks the run (data audit, 2026-12-04)", () => {
    const row = (n: number, isCorrect: boolean, usedHint = false) => ({
      questionId: `q${n}`,
      isCorrect,
      usedHint,
    });
    // three right in a row, but the middle one was given with the hint open: not Bronze
    const hinted = [row(1, true), row(2, true, true), row(3, true), row(4, false)];
    expect(setMove(0, setAnswersOf(hinted), true).to).toBe(0);
    expect(setMove(0, setAnswersOf(hinted.map((r) => ({ ...r, usedHint: false }))), true).to).toBe(
      1
    );
    // a Second chance puts the named miss right, and only that one
    const rescued = setAnswersOf([row(1, true), row(2, false), row(3, true), row(4, false)], "q2");
    expect(rescued.map((a) => a.rescued)).toEqual([false, true, false, false]);
    expect(setMove(0, rescued, true).to).toBe(1);
  });
  it("never moves a half-finished set, and never more than one level", () => {
    expect(setMove(0, oks("11111"), false).to).toBe(0);
    expect(setMove(0, oks("11111111"), true).to).toBe(1);
  });
});

describe("the study plan's easier and harder sets", () => {
  it("start two levels of difficulty away, an easier one never past the usual start", () => {
    expect(aimed(3, 7, "easier")).toEqual({ startDifficulty: 1, maxDifficulty: 3 });
    expect(aimed(3, 7, "harder")).toEqual({ startDifficulty: 5, maxDifficulty: 7 });
    expect(aimed(6, 6, "harder")).toEqual({ startDifficulty: 6, maxDifficulty: 6 });
    expect(aimed(3, 7)).toEqual({ startDifficulty: 3, maxDifficulty: 7 });
  });
  it("move a level as any set does, but an easier one never to Gold", () => {
    const right = Array.from({ length: 8 }, () => ({ ok: true }));
    expect(setMove(1, right, true, "easier").to).toBe(2);
    expect(setMove(2, right, true, "easier").to).toBe(2);
    expect(setMove(2, right, true, "harder").to).toBe(3);
  });
});

describe("Daily 10 moves", () => {
  const levels: Record<string, Level72> = { a: 0, b: 1, c: 2, d: 3, e: 4 };
  const of = (id: string) => levels[id] ?? 0;
  const risky = { atRisk: () => true };
  const one = (skillId: string, ok: boolean) => [{ skillId, ok }];

  it("all right moves a skill up one, to Silver at most: Gold and Platinum are a set's (founder, 2026-12-29)", () => {
    expect(dailyMoves(of, one("b", true))).toEqual([{ skillId: "b", from: 1, to: 2 }]);
    expect(dailyMoves(of, one("c", true))).toEqual([]);
    // however many of its ten were on it
    expect(dailyMoves(of, Array(5).fill(one("c", true)[0]))).toEqual([]);
    expect(dailyMoves(of, one("d", true))).toEqual([]);
    expect(dailyMoves(of, one("e", true))).toEqual([]);
  });
  it("warns first: a miss keeps Silver, Gold and Platinum and puts them at risk (founder, 2026-12-25)", () => {
    for (const [id, level] of [
      ["c", 2],
      ["d", 3],
      ["e", 4],
    ] as const)
      expect(dailyMoves(of, one(id, false))).toEqual([
        { skillId: id, from: level, to: level, risk: "at" },
      ]);
    expect(dailyMoves(of, one("b", false))).toEqual([]);
  });
  it("a miss at risk takes the level down one, and the lower level starts safe", () => {
    expect(dailyMoves(of, one("e", false), risky)).toEqual([{ skillId: "e", from: 4, to: 3 }]);
    expect(dailyMoves(of, one("c", false), risky)).toEqual([{ skillId: "c", from: 2, to: 1 }]);
  });
  it("never takes a Gold or Platinum away for being right, and a Gold lost to misses comes back in a set", () => {
    expect(dailyMoves(of, one("d", true), risky)).toEqual([
      { skillId: "d", from: 3, to: 3, risk: "saved" },
    ]);
    expect(dailyMoves(of, one("d", false), risky)).toEqual([{ skillId: "d", from: 3, to: 2 }]);
    expect(setMove(2, oks("11111000"), true).to).toBe(3);
  });
  it("a right answer at risk only clears the warning", () => {
    expect(dailyMoves(of, one("c", true), risky)).toEqual([
      { skillId: "c", from: 2, to: 2, risk: "saved" },
    ]);
  });
  it("two misses in one ten are one warning", () => {
    expect(dailyMoves(of, [...one("e", false), ...one("e", false)])).toEqual([
      { skillId: "e", from: 4, to: 4, risk: "at" },
    ]);
  });
  it("Bronze takes 3 right in a row here too, with the answers before this ten counted", () => {
    expect(dailyMoves(of, one("a", true))).toEqual([]);
    expect(dailyMoves(of, one("a", false), { earned: () => true })).toEqual([]);
    expect(dailyMoves(of, one("a", true), { earned: () => true })).toEqual([
      { skillId: "a", from: 0, to: 1 },
    ]);
  });
});

describe("a set and a level at risk", () => {
  it("clears it with the run that earns the level, or with a level up", () => {
    expect(setMove(4, oks("11111100"), true).clears).toBe(true);
    expect(setMove(4, oks("11111011"), true).clears).toBe(false);
    expect(setMove(2, oks("11110000"), true).clears).toBe(true);
    expect(setMove(2, oks("11111000"), true)).toMatchObject({ to: 3, clears: true });
    // half a set, or an easier one for Gold, clears nothing
    expect(setMove(4, oks("111111"), false).clears).toBe(false);
    expect(setMove(3, oks("11111111"), true, "easier").clears).toBe(false);
  });
});

describe("where a skill stands, in words", () => {
  it("tells Not started, In progress and a level at risk apart", () => {
    expect(standingOf({ level: 0 })).toBe("Not started");
    expect(standingOf({ level: 0, tried: true })).toBe("In progress");
    expect(standingOf({ level: 1, tried: true })).toBe("Bronze");
    expect(standingOf({ level: 4, atRisk: true })).toBe("Platinum, at risk");
    expect(standingCounts([{ level: 0 }, { level: 0, tried: true }, { level: 4 }])).toEqual([
      1, 1, 0, 0, 0, 1,
    ]);
  });
});

describe("coins", () => {
  it("pays weak skills more and repeats less", () => {
    const fresh = answerCoins({ ok: true, difficulty: 3, level: 0, before: 0 });
    const strong = answerCoins({ ok: true, difficulty: 3, level: 3, before: 0 });
    const repeat = answerCoins({ ok: true, difficulty: 3, level: 3, before: 1 });
    expect(fresh).toBeGreaterThan(strong);
    expect(repeat).toBe(strong / 2);
    expect(answerCoins({ ok: false, difficulty: 7, level: 0, before: 0 })).toBe(0);
  });
  it("multiplies every coin, capped at x3", () => {
    const a = { ok: true, difficulty: 3, level: 3, before: 0 };
    const one = coinsFor({ activity: "skill-set", answers: [a], levelsUp: 1, multiplier: 1 });
    const three = coinsFor({ activity: "skill-set", answers: [a], levelsUp: 1, multiplier: 9 });
    expect(one.total).toBe(
      COIN_STAND_INS.right + COIN_STAND_INS.finish["skill-set"] + COIN_STAND_INS.levelUp
    );
    expect(three.total).toBe(one.total * 3);
    expect(three.multiplier).toBe(3);
  });
  it("a run that does not count as finished pays its right answers and nothing for finishing", () => {
    const answers = [{ ok: true, difficulty: 3, level: 3, before: 0 }];
    const run = coinsFor({
      activity: "time-trial",
      answers,
      finished: false,
      levelsUp: 0,
      multiplier: 1,
    });
    expect(run.lines).toEqual([{ label: "Right answers", coins: COIN_STAND_INS.right }]);
  });
  it("an endless run pays its finishing coins only from ten answers", () => {
    const miss = { ok: false, difficulty: 3, level: 1, before: 0 };
    expect(
      coinsFor({ activity: "endless", answers: [miss], levelsUp: 0, multiplier: 1 }).total
    ).toBe(0);
  });
  it("comes to roughly 1,000 a week for a steady student before the multiplier", () => {
    const day = (right: number, total: number, level = 1) =>
      Array.from({ length: total }, (_, i) => ({ ok: i < right, difficulty: 3, level, before: 0 }));
    let week = 0;
    for (let d = 1; d <= 7; d++) {
      week += coinsFor({
        activity: "daily-ten",
        answers: day(6, 10),
        levelsUp: 0,
        streakDays: d,
        multiplier: 1,
      }).total;
      week += coinsFor({
        activity: "skill-set",
        answers: day(5, 8),
        levelsUp: d % 3 === 0 ? 1 : 0,
        multiplier: 1,
      }).total;
      week += coinsFor({
        activity: "challenge",
        answers: day(1, 2),
        levelsUp: 0,
        multiplier: 1,
      }).total;
    }
    expect(week).toBeGreaterThan(900);
    expect(week).toBeLessThan(1400);
  });

  it("pays a Daily 10 mostly for answers and progress, not for showing up", () => {
    const answers = Array.from({ length: 10 }, (_, i) => ({
      ok: i < 7,
      difficulty: 3,
      level: 1,
      before: 0,
    }));
    const run = coinsFor({
      activity: "daily-ten",
      answers,
      levelsUp: 0,
      streakDays: 5,
      multiplier: 1,
    });
    const showingUp = run.lines
      .filter((l) => l.label === "Finished" || l.label.endsWith("streak"))
      .reduce((n, l) => n + l.coins, 0);
    expect(showingUp / run.total).toBeLessThan(0.35);
  });
});

describe("challenge multiplier", () => {
  it("goes up 0.1 a right answer and 0.05 a wrong one", () => {
    const days = [
      { day: "2026-11-20", answers: [{ ok: true }, { ok: false }] },
      { day: "2026-11-21", answers: [{ ok: true }, { ok: true }] },
    ];
    expect(multiplierOn(days, "2026-11-22")).toBe(1.35);
  });
  it("resets after a whole day missed, including all of yesterday", () => {
    const days = [
      { day: "2026-11-18", answers: [{ ok: true }, { ok: true }] },
      { day: "2026-11-20", answers: [{ ok: true }] },
    ];
    expect(multiplierOn(days, "2026-11-21")).toBe(1.1);
    expect(multiplierOn(days, "2026-11-22")).toBe(1);
  });
  it("keeps going over a day kept with a Streak saver, adding nothing for it", () => {
    const days = [
      { day: "2026-11-19", answers: [{ ok: true }, { ok: true }] },
      { day: "2026-11-21", answers: [{ ok: true }] },
    ];
    expect(multiplierOn(days, "2026-11-22")).toBe(1.1);
    expect(multiplierOn(days, "2026-11-22", ["2026-11-20"])).toBe(1.3);
    // yesterday saved: today has not reset it
    expect(multiplierOn(days.slice(0, 1), "2026-11-21", ["2026-11-20"])).toBe(1.2);
  });
  it("is capped at x3", () => {
    const days = Array.from({ length: 15 }, (_, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, "0")}`,
      answers: [{ ok: true }, { ok: true }],
    }));
    expect(multiplierOn(days, "2026-11-16")).toBe(3);
  });
});
