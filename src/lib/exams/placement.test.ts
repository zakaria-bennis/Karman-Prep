import { describe, expect, it } from "vitest";
import {
  examLevel,
  examName,
  examOrder,
  examPath,
  formOfShown,
  nextExam,
  PLACEMENT_FORM,
  shownNumber,
} from "./placement";
import { examsOnPlan } from "./plan-exams";

const TWENTY = Array.from({ length: 20 }, (_, i) => i + 1);

describe("the next exam", () => {
  it("is the first one not finished yet, in the order they are taken, whatever the count", () => {
    expect(nextExam([])).toBe(PLACEMENT_FORM);
    expect(examName(nextExam([PLACEMENT_FORM])!)).toBe("Full-length exam 1");
    // Exam 1 taken twice is still followed by Exam 2, not by a third
    expect(examName(nextExam([PLACEMENT_FORM, 11, 11])!)).toBe("Full-length exam 2");
    // the placement exam skipped: it is still the first to take
    expect(nextExam([11, 15])).toBe(PLACEMENT_FORM);
    expect(nextExam([PLACEMENT_FORM, ...TWENTY])).toBeNull();
  });
});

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
