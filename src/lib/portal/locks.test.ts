import { describe, expect, it } from "vitest";
import { FREE_PLAN, PRACTICE_PLAN, PRO_PLAN, QUESTION_BANK } from "@/lib/marketing/offer";
import {
  checkoutHref,
  examLimitWords,
  isLocked,
  planCard,
  upgradesFor,
  upgradeWords,
} from "./locks";

const open = { questionsLeft: null };
const freeFresh = { questionsLeft: 100 };
const freeSpent = { questionsLeft: 0 };

describe("which plans the portal offers", () => {
  it("offers Free both plans, a Practice plan Pro, and nothing beyond Pro", () => {
    expect(upgradesFor("free")).toEqual(["practice", "pro"]);
    expect(upgradesFor("practice")).toEqual(["pro"]);
    expect(upgradesFor("school")).toEqual(["pro"]);
    expect(upgradesFor("pro")).toEqual([]);
    expect(upgradesFor("cohort")).toEqual([]);
    expect(upgradesFor("private-20")).toEqual([]);
  });

  it("offers only Pro for workshops, which Practice does not have", () => {
    expect(upgradesFor("free", "workshops")).toEqual(["pro"]);
    expect(upgradesFor("free", "questions")).toEqual(["practice", "pro"]);
    expect(upgradesFor("practice", "workshops")).toEqual(["pro"]);
  });

  it("offers only Pro for level 7, and Free both plans for an exam", () => {
    expect(upgradesFor("free", "hardest")).toEqual(["pro"]);
    expect(upgradesFor("school", "hardest")).toEqual(["pro"]);
    expect(upgradesFor("free", "exam")).toEqual(["practice", "pro"]);
    expect(upgradesFor("practice", "exam")).toEqual(["pro"]);
    expect(upgradesFor("pro", "exam")).toEqual([]);
  });
});

describe("what is locked", () => {
  it("locks new questions only once Free's are used", () => {
    expect(isLocked("questions", "free", freeFresh)).toBe(false);
    expect(isLocked("questions", "free", freeSpent)).toBe(true);
    expect(isLocked("questions", "pro", open)).toBe(false);
  });

  it("keeps the predicted score for paying plans", () => {
    expect(isLocked("score", "free", freeFresh)).toBe(true);
    expect(isLocked("score", "practice", open)).toBe(false);
  });

  it("opens workshops to Pro and the taught plans only", () => {
    expect(isLocked("workshops", "free", freeFresh)).toBe(true);
    expect(isLocked("workshops", "practice", open)).toBe(true);
    expect(isLocked("workshops", "school", open)).toBe(true);
    expect(isLocked("workshops", "pro", open)).toBe(false);
    expect(isLocked("workshops", "cohort", open)).toBe(false);
    expect(isLocked("workshops", "private-10", open)).toBe(false);
  });

  it("never locks the plan page itself", () => {
    expect(isLocked("plan", "free", freeSpent)).toBe(false);
  });
});

describe("the sheet's words and plans", () => {
  it("names each plan's exams from offer.ts", () => {
    const { practiceTests, proTests } = QUESTION_BANK;
    expect(examLimitWords("practice")).toEqual({
      title: `Exams ${practiceTests + 1} to ${proTests} come with Pro`,
      say: `Practice includes ${practiceTests} full-length exams. Pro has ${proTests}.`,
    });
    expect(examLimitWords("school")).toEqual(examLimitWords("practice"));
    expect(examLimitWords("free").say).toContain("placement exam");
    expect(upgradeWords("exam", ["pro"])).toEqual(examLimitWords("practice"));
    expect(upgradeWords("exam", ["practice", "pro"])).toEqual(examLimitWords("free"));
  });

  it("names Free's limit from offer.ts", () => {
    expect(upgradeWords("questions", ["practice", "pro"]).title).toContain(
      String(FREE_PLAN.questionLimit)
    );
  });

  it("speaks of Pro alone when Pro is the only way up", () => {
    expect(upgradeWords("score", ["pro"]).title).toBe("Your predicted score comes with Pro");
    expect(upgradeWords("score", ["practice", "pro"]).title).toBe(
      "Your predicted score comes with Practice or Pro"
    );
  });

  it("prices each plan by term from offer.ts", () => {
    expect(planCard("practice", "month").price).toBe(`$${PRACTICE_PLAN.monthly}`);
    expect(planCard("practice", "quarter").price).toBe(`$${PRACTICE_PLAN.threeMonths}`);
    expect(planCard("pro", "month").price).toBe(`$${PRO_PLAN.monthly}`);
    expect(planCard("pro", "quarter").per).toBe("for 3 months");
  });

  it("counts exams and questions from offer.ts", () => {
    expect(planCard("pro", "month").lines.join(" ")).toContain(String(QUESTION_BANK.proTests));
    expect(planCard("practice", "month").lines.join(" ")).toContain(
      String(QUESTION_BANK.practiceTests)
    );
  });

  it("sends each plan to checkout with its term", () => {
    expect(checkoutHref("pro", "quarter")).toBe("/checkout/start?plan=pro&term=quarter");
  });

  it("locks the parent portal on Free and Practice and offers Pro for it", () => {
    expect(isLocked("parent", "free", freeFresh)).toBe(true);
    expect(isLocked("parent", "practice", freeFresh)).toBe(true);
    expect(isLocked("parent", "school", freeFresh)).toBe(true);
    expect(isLocked("parent", "pro", freeFresh)).toBe(false);
    expect(isLocked("parent", "cohort", freeFresh)).toBe(false);
    expect(upgradesFor("free", "parent")).toEqual(["pro"]);
    expect(upgradesFor("practice", "parent")).toEqual(["pro"]);
    expect(upgradeWords("parent", ["pro"]).title).toBe("A parent portal comes with Pro");
  });
});
