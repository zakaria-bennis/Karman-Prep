import { describe, expect, it } from "vitest";
import { QUESTION_BANK } from "@/lib/marketing/offer";
import { PLAN_ENTITLEMENTS } from "@/lib/plans/catalog";
import { examsOnPlan } from "./plan-exams";
import { formOfShown, PLACEMENT_FORM } from "./placement";

const ALL = [PLACEMENT_FORM, ...Array.from({ length: 20 }, (_, i) => i + 1)];
/** The stored exams behind the numbers shown, sorted: what a set of opened exams is compared with. */
const shown = (...numbers: number[]) => numbers.map(formOfShown).sort((a, b) => a - b);
const opened = (limit: number | null) => [...examsOnPlan(ALL, limit)].sort((a, b) => a - b);

describe("which exams a plan opens (founder, 2026-11-29)", () => {
  it("gives Practice and a school seat the placement exam and exams 1 to 5", () => {
    for (const id of ["practice", "school"] as const)
      expect(opened(PLAN_ENTITLEMENTS[id].fullLengthTestLimit)).toEqual(shown(1, 2, 3, 4, 5, 99));
    expect(QUESTION_BANK.practiceTests).toBe(5);
  });

  it("gives Pro the placement exam and all 20", () => {
    expect(opened(PLAN_ENTITLEMENTS.pro.fullLengthTestLimit)).toEqual([...ALL.slice(1), 99]);
  });

  it("keeps the cohort and private packages on every exam", () => {
    for (const id of ["cohort", "private-10", "private-20"] as const)
      expect(PLAN_ENTITLEMENTS[id].fullLengthTestLimit).toBeNull();
    expect(examsOnPlan([...ALL, 21], null).has(21)).toBe(true);
  });

  it("gives Free only the placement exam", () => {
    expect(opened(PLAN_ENTITLEMENTS.free.fullLengthTestLimit)).toEqual([99]);
  });

  it("never counts the placement exam, and takes the numbered exams in order", () => {
    expect(examsOnPlan([3, 1, 2, PLACEMENT_FORM].map(formOfShown), 2)).toEqual(
      new Set(shown(PLACEMENT_FORM, 1, 2))
    );
    expect(examsOnPlan([1, 2], 0).size).toBe(0);
  });
});
