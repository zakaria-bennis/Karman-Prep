// SAT scores by program: every number is one the SAT can give, a range is never read as a rule, and a
// scholarship table only ever goes up.
import { describe, expect, it } from "vitest";
import { ALABAMA, FIELDS, MISSISSIPPI, nextGoal, PROGRAMS, reachOf, worth } from "./programs";

const ALL = FIELDS.flatMap((f) => PROGRAMS[f]);

describe("the programs", () => {
  it.each(ALL)("$at $name has one kind of number and its own source", (p) => {
    expect([p.range, p.least, p.cut, p.average].filter(Boolean)).toHaveLength(1);
    for (const n of p.range ?? [reachOf(p)]) {
      expect(n % 10).toBe(0);
      expect(n).toBeGreaterThanOrEqual(900);
      expect(n).toBeLessThanOrEqual(1600);
    }
    if (p.range) expect(p.range[0]).toBeLessThan(p.range[1]);
    expect(p.url).toMatch(/^https:\/\//);
  });

  it("aim for the bottom of a range, then its top, then nothing", () => {
    const purdue = PROGRAMS.computing.find((p) => p.at === "Purdue")!;
    expect(nextGoal(purdue, 1300)).toBe(1420);
    expect(nextGoal(purdue, 1420)).toBe(1530);
    expect(nextGoal(purdue, 1530)).toBeNull();
    const rule = PROGRAMS.engineering.find((p) => p.least)!;
    expect(nextGoal(rule, rule.least!)).toBeNull();
  });
});

describe("what a score is worth", () => {
  it("reads each university's own table", () => {
    // below its first step, grades alone pay
    expect(worth(MISSISSIPPI, 1290)).toEqual({ now: 9500, next: [1300, 10000], tier: -1 });
    expect(worth(MISSISSIPPI, 1360).now).toBe(15000);
    expect(worth(ALABAMA, 1190).now).toBe(0);
    expect(worth(ALABAMA, 1350)).toEqual({ now: 15000, next: [1360, 24000], tier: 3 });
    expect(worth(ALABAMA, 1600)).toEqual({ now: 28000, next: null, tier: 5 });
  });

  it.each([ALABAMA, MISSISSIPPI])("goes up with every step at $at", ({ base, tiers }) => {
    expect(tiers[0][1]).toBeGreaterThan(base);
    for (let i = 1; i < tiers.length; i++) {
      expect(tiers[i][0]).toBeGreaterThan(tiers[i - 1][0]);
      expect(tiers[i][1]).toBeGreaterThan(tiers[i - 1][1]);
    }
  });
});
