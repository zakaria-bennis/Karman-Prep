// What a first day pays (founder, 2026-12-29: "day one can end with a mystery box"): a first Daily 10, 6 of 10
// right, a new student at level 0 on day one of a streak, no multiplier. The amounts are coinsFor's own.
import { describe, expect, it } from "vitest";
import { coinsFor, firstTryShares, withFirstTries } from "./earn";

/** 6 right of 10; `hard` of the six at difficulty 5 or more, over `skills` different skills. */
const firstDay = (hard: number, skills: number, multiplier = 1) => {
  const run = coinsFor({
    activity: "daily-ten",
    answers: Array.from({ length: 10 }, (_, i) => ({
      ok: i < 6,
      difficulty: i < hard ? 5 : 3,
      level: 0,
      before: 0,
    })),
    levelsUp: 0,
    streakDays: 1,
    multiplier,
  });
  const coins = firstTryShares(skills, multiplier).reduce((n, c) => n + c, 0);
  return withFirstTries(run, { skills, coins });
};

describe("a first Daily 10, 6 of 10 right", () => {
  it("over ten skills comes to 307, enough for a 300 coin box", () => {
    expect(firstDay(0, 10)).toEqual({
      total: 307,
      multiplier: 1,
      lines: [
        { label: "Right answers", coins: 45 },
        { label: "Finished", coins: 10 },
        { label: "1-day streak", coins: 2 },
        { label: "First try in 10 skills", coins: 250 },
      ],
    });
  });
  it("over nine skills falls short: 282, or 300 with all six right ones hard", () => {
    expect(firstDay(0, 9).total).toBe(282);
    expect(firstDay(6, 9).total).toBe(300);
  });
});

describe("the first tries' line", () => {
  it("goes before the multiplier, and the lines always add up to the total", () => {
    for (const multiplier of [1, 1.05, 1.1, 1.37, 3])
      for (const skills of [1, 3, 7, 10]) {
        const e = firstDay(2, skills, multiplier);
        expect(e.lines.reduce((n, l) => n + l.coins, 0)).toBe(e.total);
        expect(e.lines.at(multiplier > 1 ? -2 : -1)?.label).toMatch(/^First try in/);
      }
  });
  it("splits what they are worth together into whole coins", () => {
    expect(firstTryShares(3, 1.1)).toEqual([28, 27, 28]);
    expect(firstTryShares(79, 1).reduce((n, c) => n + c, 0)).toBe(1975);
    expect(firstTryShares(0, 2)).toEqual([]);
  });
  it("adds nothing without any", () => {
    const run = coinsFor({ activity: "endless", answers: [], levelsUp: 0, multiplier: 1 });
    expect(withFirstTries(run, { skills: 0, coins: 0 })).toBe(run);
  });
});
