import { describe, expect, it } from "vitest";
import { readStudyChoice } from "./study-choice";

describe("readStudyChoice", () => {
  it("reads the saved hours and days", () => {
    expect(readStudyChoice({ studyPlan: { hours: 5, days: [1, 3, 6] } })).toEqual({
      hours: 5,
      days: [1, 3, 6],
    });
  });
  it("is null with no plan, or one that does not hold up", () => {
    expect(readStudyChoice({})).toBeNull();
    expect(readStudyChoice(null)).toBeNull();
    expect(readStudyChoice({ studyPlan: { hours: 5, days: [] } })).toBeNull();
    expect(readStudyChoice({ studyPlan: { hours: 5, days: [9] } })).toBeNull();
  });
});
