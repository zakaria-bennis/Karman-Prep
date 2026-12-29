import { describe, expect, it } from "vitest";
import { mixSkills, rankMistakes, type Mistake } from "./mistake-set";

// Which mistakes a mistake set asks (founder, 2026-12-28). Invented ids only.
type M = Mistake & { skill: string };
const NOW = new Date("2026-12-28T20:00:00Z");
const TODAY = "2026-12-28T18:00:00Z";
const YESTERDAY = "2026-12-27T18:00:00Z";
const BEFORE = "2026-12-20T18:00:00Z";
const miss = (questionId: string, skill: string, at = BEFORE, times = 1): M => ({
  questionId,
  skill,
  at,
  times,
});
const skillOf = (m: M) => m.skill;
/** Repeatable chance. */
const chance = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const ids = (ms: readonly M[]) => ms.map((m) => m.questionId);
const many = (n: number, at: string, name: string) =>
  Array.from({ length: n }, (_, i) => miss(`${name}${i}`, `s-${name}${i % 6}`, at));

describe("which mistakes", () => {
  it("leaves out today's and yesterday's while there are enough older ones", () => {
    const all = [...many(8, TODAY, "t"), ...many(8, YESTERDAY, "y"), ...many(12, BEFORE, "b")];
    for (let s = 1; s < 30; s++)
      expect(ids(rankMistakes(all, skillOf, NOW, chance(s)).slice(0, 10)).join()).not.toMatch(
        /[ty]/
      );
  });

  it("fills up with yesterday's, then today's, and never loses or repeats one", () => {
    const all = [...many(4, TODAY, "t"), ...many(3, YESTERDAY, "y"), ...many(5, BEFORE, "b")];
    const got = ids(rankMistakes(all, skillOf, NOW, chance(3)));
    expect(got.map((id) => id[0]).join("")).toBe("bbbbbyyytttt");
    expect(new Set(got).size).toBe(12);
  });

  it("asks today's when there is nothing else", () => {
    expect(ids(rankMistakes([miss("one", "a", TODAY)], skillOf, NOW))).toEqual(["one"]);
    expect(rankMistakes([], skillOf, NOW)).toEqual([]);
  });

  it("asks one missed more than once sooner, more often than not", () => {
    const all = [miss("often", "a", BEFORE, 4), ...many(11, BEFORE, "b")];
    let first = 0;
    for (let s = 1; s <= 400; s++)
      if (ids(rankMistakes(all, skillOf, NOW, chance(s * 7919)).slice(0, 3)).includes("often"))
        first++;
    // by chance alone it would be a quarter of them
    expect(first).toBeGreaterThan(180);
  });

  it("gives one skill three places at most while others have mistakes", () => {
    const all = [
      ...Array.from({ length: 30 }, (_, i) => miss(`big${i}`, "big")),
      ...many(8, BEFORE, "b"),
    ];
    for (let s = 1; s < 30; s++) {
      const got = rankMistakes(all, skillOf, NOW, chance(s)).slice(0, 10);
      expect(got.filter((m) => m.skill === "big").length).toBeLessThanOrEqual(3);
    }
  });

  it("is another set another time", () => {
    const all = many(40, BEFORE, "b");
    const set = (s: number) => ids(rankMistakes(all, skillOf, NOW, chance(s)).slice(0, 10));
    expect(set(11)).not.toEqual(set(99));
  });
});

describe("in what order", () => {
  it("never asks a skill twice in a row where that can be helped", () => {
    const set = ["a", "a", "a", "a", "a", "b", "b", "b", "c", "d"].map((s, i) => miss(`q${i}`, s));
    for (let s = 1; s < 200; s++) {
      const got = mixSkills(set, skillOf, chance(s));
      expect(new Set(ids(got)).size).toBe(10);
      expect(got.some((m, i) => i > 0 && m.skill === got[i - 1].skill)).toBe(false);
    }
  });

  it("still asks them all when they are on one skill", () => {
    const set = [miss("x", "a"), miss("y", "a"), miss("z", "a")];
    expect(ids(mixSkills(set, skillOf)).sort()).toEqual(["x", "y", "z"]);
  });
});
