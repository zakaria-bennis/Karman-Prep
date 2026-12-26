import { describe, expect, it } from "vitest";
import { BILL, billOf, nextOf, type Gpa } from "./west-virginia-bill";
import { moreSays, nextScore, scoreSays } from "./west-virginia";

const at = (score: number, gpa: Gpa) => ({ score, gpa });

describe("one year's bill at WVU", () => {
  it("pays PROMISE from 1080 and a 3.0, and WVU's own level by GPA", () => {
    expect(billOf(at(1070, 3))).toEqual({ state: 0, wvu: 2500, left: 10_200 });
    expect(billOf(at(1080, 3))).toEqual({ state: 5500, wvu: 2500, left: 4700 });
    expect(billOf(at(1080, 3.5))).toEqual({ state: 5500, wvu: 3500, left: 3700 });
    expect(billOf(at(1350, 3.8))).toEqual({ state: 5500, wvu: 4500, left: 2700 });
  });

  it("pays the top level only with both the 1360 and the 3.8", () => {
    expect(billOf(at(1360, 3.8))).toEqual({ state: 5500, wvu: 6000, left: 1200 });
    expect(billOf(at(1600, 3.5)).wvu).toBe(3500);
  });

  it("pays nothing under a 3.0, whatever the score", () => {
    expect(billOf(at(1600, 0))).toEqual({ state: 0, wvu: 0, left: BILL });
  });

  it("names the next score that pays this student more, and only a score that does", () => {
    expect(nextOf(at(1000, 3))).toEqual({ score: 1080, adds: 5500 });
    expect(nextOf(at(1200, 3.8))).toEqual({ score: 1360, adds: 1500 });
    expect(nextOf(at(1200, 3.5))).toBeNull();
    expect(nextOf(at(1000, 0))).toBeNull();
    expect(nextOf(at(1360, 3.8))).toBeNull();
  });

  it("says what would change the bill when no score does", () => {
    expect(moreSays(at(1200, 3.8))).toBe("At 1360, you'd get $1,500 more a year.");
    expect(moreSays(at(1200, 0))).toContain("3.0 GPA");
    expect(moreSays(at(1200, 3.5))).toContain("3.8 GPA");
    expect(moreSays(at(1400, 3.8))).toContain("the most");
    expect(moreSays(at(1400, 3.5))).not.toContain("the most");
  });

  it("says how far a score is from the next one", () => {
    expect([1000, 1080, 1360].map(nextScore)).toEqual([1080, 1360, null]);
    expect(scoreSays(1000)).toContain("80 points from 1080");
    expect(scoreSays(1200)).toContain("160 more points reach 1360");
    expect(scoreSays(1400)).toContain("$11,500 a year");
  });
});
