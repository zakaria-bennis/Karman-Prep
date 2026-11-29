import { describe, expect, it } from "vitest";
import { REC_MAX, recommendHomework } from "./homework-rec";

describe("recommendHomework", () => {
  it("puts what was taught first, then what is still missed, then the exam", () => {
    expect(
      recommendHomework({
        covered: ["Probability"],
        missed: [{ skill: "Verb tense" }, { skill: "Probability" }],
        costly: [{ name: "Circle equations" }],
        open: [],
      })
    ).toEqual([
      { skill: "Probability", why: "Taught today" },
      { skill: "Verb tense", why: "Still missing it" },
      { skill: "Circle equations", why: "Cost points on the exam" },
    ]);
  });
  it("leaves out open homework and anything that is not one of the 72", () => {
    expect(
      recommendHomework({
        covered: ["Probability", "Made up skill"],
        missed: [{ skill: "Verb tense" }],
        costly: [],
        open: ["Probability"],
      }).map((r) => r.skill)
    ).toEqual(["Verb tense"]);
  });
  it("stops at one hour's homework", () => {
    expect(
      recommendHomework({
        covered: ["Probability", "Verb tense", "Triangles", "Radians"],
        missed: [],
        costly: [],
        open: [],
      })
    ).toHaveLength(REC_MAX);
  });
});
