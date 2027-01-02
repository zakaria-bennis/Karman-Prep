import { describe, expect, it } from "vitest";
import { GUARANTEE } from "@/lib/marketing/offer";
import { stepsFor } from "./ExamReach";

describe("where a score can take a student", () => {
  it("every step says the points really added, near the top too", () => {
    for (let total = 400; total <= 1600; total += 10)
      for (const promise of [false, true])
        for (const step of stepsFor(total, [], promise)) {
          expect(step.score).toBeLessThanOrEqual(GUARANTEE.topScore);
          if (step.key !== "now") expect(step.title).toBe(`+${step.score - total}`);
          // what is said of 300 points is said of 300 points only
          if (step.fact) expect(step.score - total).toBe(300);
        }
  });
});
