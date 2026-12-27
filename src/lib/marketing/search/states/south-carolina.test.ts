// South Carolina: who gets which scholarship at each edge of the state's rules, what it pays, and that the page's
// words say the same.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  awardOf,
  nextOf,
  SCORES,
  totalOf,
  yearsOf,
  type Gpa,
  type Rank,
  type Student,
} from "./carolina-awards";
import { CAROLINA_CARD, CAROLINA_PAGE, moreSays, SCHOOLS, scoreSays } from "./south-carolina";

const s = (score: number, gpa: Gpa, rank: Rank, major = false): Student => ({
  score,
  gpa,
  rank,
  major,
});
const EVERY: Student[] = [];
for (let score = 400; score <= 1600; score += 10)
  for (const gpa of [0, 3, 3.5, 4] as const)
    for (const rank of ["top6", "top30", "other"] as const)
      for (const major of [false, true]) EVERY.push(s(score, gpa, rank, major));

describe("the state's rules", () => {
  it.each([
    // Palmetto Fellows: all three
    [s(1200, 3.5, "top6"), "palmetto"],
    [s(1190, 3.5, "top6"), "life"],
    [s(1200, 3, "top6"), "life"],
    [s(1200, 3.5, "top30"), "life"],
    // or a 1400 and a 4.0, at any rank
    [s(1400, 4, "other"), "palmetto"],
    [s(1390, 4, "other"), "life"],
    [s(1400, 3.5, "other"), "life"],
    // LIFE: any two of the three
    [s(1100, 3, "other"), "life"],
    [s(1090, 3, "other"), "hope"],
    [s(1090, 3, "top30"), "life"],
    [s(1100, 0, "top30"), "life"],
    [s(1100, 0, "other"), null],
    [s(1090, 0, "top30"), null],
  ])("%o gets %s", (student, award) => expect(awardOf(student)).toBe(award));

  it("pays what the state lists", () => {
    expect(totalOf("palmetto", false)).toBe(29_200);
    expect(totalOf("palmetto", true)).toBe(36_700);
    expect(totalOf("life", false)).toBe(20_000);
    expect(totalOf("life", true)).toBe(27_500);
    // HOPE is for the first year, and has no extra for a major
    expect(yearsOf("hope", true).map((y) => y.pays + y.extra)).toEqual([2800, 0, 0, 0]);
    expect(totalOf(null, true)).toBe(0);
  });

  it("a higher score never pays less, and the next score named is the first that pays more", () => {
    for (const student of EVERY) {
      const now = totalOf(awardOf(student), student.major);
      const more = SCORES.filter(
        (score) =>
          score > student.score && totalOf(awardOf({ ...student, score }), student.major) > now
      );
      expect(nextOf(student)?.score).toBe(more[0]);
      if (student.score < 1600)
        expect(
          totalOf(awardOf({ ...student, score: student.score + 10 }), student.major)
        ).toBeGreaterThanOrEqual(now);
    }
  });
});

describe("the page's words", () => {
  it("say what each score does, at its edges", () => {
    expect(scoreSays(1090)).toContain("You're 10 points from 1100, the score for LIFE");
    expect(scoreSays(1100)).toMatch(/^1100 meets the score for LIFE.*100 more points reach 1200/);
    expect(scoreSays(1200)).toMatch(/^1200 opens Palmetto Fellows, up to \$29,200/);
    expect(scoreSays(1400)).toContain("whatever your class rank");
  });

  it("always have a next step, and only promise a score that pays", () => {
    for (const student of EVERY) {
      const says = moreSays(student);
      expect(says).not.toMatch(/undefined|null|NaN/);
      expect(/^At \d+, you'd get/.test(says)).toBe(nextOf(student) !== null);
    }
    expect(moreSays(s(1150, 4, "other"))).toBe(
      "At 1400, you'd get Palmetto Fellows: up to $9,200 more."
    );
  });

  it("the table and the share picture carry the same three scores", () => {
    const scores = SCORES.map(String);
    expect(CAROLINA_PAGE.asks.rows[0].slice(1)).toEqual(scores);
    expect(CAROLINA_CARD.rows.map((r) => r.score)).toEqual(scores);
  });

  it("never say the SAT isn't needed", () => {
    expect(JSON.stringify([CAROLINA_PAGE, SCHOOLS])).not.toMatch(
      /test.optional|not (needed|required)|—/i
    );
  });
});

it("every range is one the SAT can give, from the university's own page, with a logo that is there", () => {
  for (const { name, logo, url, groups } of SCHOOLS) {
    expect(url, name).toMatch(/^https:\/\/([^/]+\.)?(sc|clemson|charleston)\.edu\//);
    for (const g of groups) {
      expect(g.from % 10 || g.to % 10, g.who).toBe(0);
      expect(g.from, g.who).toBeLessThan(g.to);
    }
    if (logo)
      for (const hour of ["", "night/"])
        expect(existsSync(`public/site/schools/${hour}${logo}.svg`), name).toBe(true);
  }
});
