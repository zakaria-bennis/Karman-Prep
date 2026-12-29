import { describe, expect, it } from "vitest";
import { FINDER_PARENT, goalStart } from "./shared";

describe("where the goal wheel opens", () => {
  it("opens 200 above the score the student gave", () => {
    expect(goalStart(1090)).toBe(1290);
    expect(goalStart(1550)).toBe(1600);
  });

  it("opens mid-scale for a student with no SAT yet, never at 550", () => {
    expect(goalStart(null)).toBe(1200);
  });
});

describe("the plan finder's answers for a parent", () => {
  it("speak of the student, never of the parent as the one learning", () => {
    const answers = [
      ...Object.values(FINDER_PARENT.study.options),
      ...Object.values(FINDER_PARENT.miss.options),
      ...Object.values(FINDER_PARENT.prior.options),
    ];
    for (const a of answers) expect(a).not.toMatch(/\b(me|my|I|I'm)\b/);
  });
});
