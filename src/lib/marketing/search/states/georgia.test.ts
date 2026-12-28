import { describe, expect, it } from "vitest";
import { ASKS, indexOf, INDEX_TOP, needed, nextNeeded } from "./georgia-index";
import { GEORGIA, GEORGIA_PAGE, nextScore, scoreSays } from "./georgia";

const at = (short: string) => ASKS.find((a) => a.short === short)!;

describe("the Freshman Index", () => {
  it("is the state's own example: a 2.9, 480 and 440 make 2351", () => {
    expect(indexOf({ gpa: 2.9, score: 920 })).toEqual({ grades: 1450, sat: 901, total: 2351 });
    expect(INDEX_TOP).toBe(3622);
  });

  it("100 points on the SAT raise it by a little more than 0.2 on the GPA, as the page says", () => {
    const now = indexOf({ gpa: 3, score: 1000 }).total;
    expect(indexOf({ gpa: 3, score: 1100 }).total - now).toBe(106);
    expect(indexOf({ gpa: 3.2, score: 1000 }).total - now).toBe(100);
  });

  it("asks a lower GPA for a higher score, down to the sections each university asks for", () => {
    const state = at("Georgia State");
    expect([2.7, 2.75, 3, 3.2, 4].map((gpa) => needed(state, gpa))).toEqual([
      null,
      1140,
      1020,
      920,
      920,
    ]);
    expect(needed(at("Augusta"), 2.95)).toBeNull();
    expect(needed(at("Augusta"), 3)).toBe(1020);
    expect(needed(at("Kennesaw State"), 3)).toBe(990);
    expect(needed(at("Georgia Southern"), 2.5)).toBe(920);
  });

  it("the score it names is the lowest that works", () => {
    for (const a of ASKS)
      for (let gpa = a.gpa; gpa <= 4; gpa += 0.05) {
        const score = needed(a, gpa)!;
        expect(indexOf({ score, gpa }).total).toBeGreaterThanOrEqual(a.index);
        if (score > a.reading + a.math)
          expect(indexOf({ score: score - 10, gpa }).total).toBeLessThan(a.index);
      }
  });

  it("names the next minimum with the same GPA, and none once all are met", () => {
    expect(nextNeeded({ score: 900, gpa: 3 })).toBe(920);
    expect(nextNeeded({ score: 920, gpa: 3 })).toBe(990);
    expect(nextNeeded({ score: 1000, gpa: 3 })).toBe(1020);
    expect(nextNeeded({ score: 1020, gpa: 3 })).toBeNull();
    expect(nextNeeded({ score: 900, gpa: 2 })).toBeNull();
  });
});

describe("Georgia's page", () => {
  it("says how far a score is from the next one", () => {
    expect([1000, 1200, 1360, 1510].map(nextScore)).toEqual([1200, 1360, 1510, null]);
    expect(scoreSays(1190)).toContain("10 points from 1200");
    expect(scoreSays(1200)).toContain("160 more points reach 1360");
    expect(scoreSays(1360)).toContain("at or above 1360");
    expect(scoreSays(1510)).toContain("Honors College");
  });

  it("has the hardest to get into at the top, for the water line", () => {
    const starts = GEORGIA.colleges.map((c) => c.from);
    expect(starts).toEqual([...starts].sort((a, b) => b - a));
  });

  it("never says the SAT isn't needed, and never sells a 1200 as more than HOPE by much", () => {
    const words = JSON.stringify(GEORGIA_PAGE);
    expect(words).not.toMatch(/test.optional|not (needed|required)|—/i);
    expect(words).toContain("pays a little less");
  });
});
