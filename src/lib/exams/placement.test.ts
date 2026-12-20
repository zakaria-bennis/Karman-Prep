import { describe, expect, it } from "vitest";
import {
  examLevel,
  examName,
  examOrder,
  examPath,
  formOfShown,
  PLACEMENT_FORM,
  shownNumber,
} from "./placement";
import { examsOnPlan } from "./plan-exams";

const TWENTY = Array.from({ length: 20 }, (_, i) => i + 1);

describe("the number an exam is shown by", () => {
  it("gives each of the twenty its own number from 1 to 20, and back", () => {
    const shown = TWENTY.map(shownNumber);
    expect([...shown].sort((a, b) => a - b)).toEqual(TWENTY);
    for (const form of TWENTY) expect(formOfShown(shownNumber(form))).toBe(form);
  });

  it("puts every easier-built exam (odd) before every harder-built one (even)", () => {
    for (const form of TWENTY) expect(shownNumber(form) <= 10).toBe(form % 2 === 1);
    // the easiest and the hardest measured on 2026-12-19
    expect(shownNumber(11)).toBe(1);
    expect(shownNumber(18)).toBe(20);
  });

  it("leaves the placement exam as it is", () => {
    expect(shownNumber(PLACEMENT_FORM)).toBe(PLACEMENT_FORM);
    expect(formOfShown(PLACEMENT_FORM)).toBe(PLACEMENT_FORM);
    expect(examName(PLACEMENT_FORM)).toBe("Placement exam");
    expect(examLevel(PLACEMENT_FORM)).toBeNull();
    expect(examPath(PLACEMENT_FORM)).toBe("/learn/exam/99");
  });

  it("names, orders and links exams by the shown number", () => {
    expect(examName(11, true)).toBe("Exam 1");
    expect(examName(18)).toBe("Full-length exam 20");
    expect(examPath(11)).toBe("/learn/exam/1");
    expect(examOrder([...TWENTY, PLACEMENT_FORM]).slice(0, 4)).toEqual([PLACEMENT_FORM, 11, 15, 7]);
  });

  it("calls Exam 1 to 7 easy, 8 to 13 medium and 14 to 20 hard", () => {
    const levels = TWENTY.map((shown) => examLevel(formOfShown(shown)));
    expect(levels.slice(0, 7).every((l) => l === "easy")).toBe(true);
    expect(levels.slice(7, 13).every((l) => l === "medium")).toBe(true);
    expect(levels.slice(13).every((l) => l === "hard")).toBe(true);
  });

  it("opens a plan's first exams by the shown number", () => {
    const open = examsOnPlan([...TWENTY, PLACEMENT_FORM], 5);
    expect([...open].sort((a, b) => a - b)).toEqual([3, 7, 9, 11, 15, PLACEMENT_FORM]);
  });
});
