import { describe, expect, it } from "vitest";
import {
  FREE_PLAN,
  PRO_DEFAULT_TERM,
  PRO_PLAN,
  PRO_TERMS,
  QUESTION_BANK,
} from "@/lib/marketing/offer";
import {
  DEFAULT_TERM,
  TERM_CHOICES,
  checkoutHref,
  examLimitWords,
  giverOf,
  givenWords,
  isLocked,
  sellsPro,
  offersPro,
  proCard,
  upgradeWords,
} from "./locks";

const open = { questionsLeft: null };
const freeFresh = { questionsLeft: 100 };
const freeSpent = { questionsLeft: 0 };

describe("who the portal offers Pro to", () => {
  it("offers Pro to Free and to a student given Practice, and nothing beyond Pro", () => {
    expect(offersPro("free")).toBe(true);
    expect(offersPro("practice")).toBe(true);
    expect(offersPro("school")).toBe(true);
    expect(offersPro("pro")).toBe(false);
    expect(offersPro("cohort")).toBe(false);
    expect(offersPro("private-20")).toBe(false);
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

describe("the sheet's words and Pro's terms", () => {
  it("names each plan's exams from offer.ts", () => {
    const { proTests } = QUESTION_BANK;
    expect(examLimitWords("pro").title).toBe(`Pro has ${proTests} full-length exams`);
    expect(examLimitWords("practice")).toEqual(examLimitWords("pro"));
    expect(examLimitWords("free")).toEqual({
      title: "Full-length exams come with Pro",
      say: `Free includes the placement exam. Pro has ${proTests} full-length exams.`,
    });
    expect(upgradeWords("exam", "practice")).toEqual(examLimitWords("practice"));
    expect(upgradeWords("exam", "free")).toEqual(examLimitWords("free"));
  });

  it("names Free's limit from offer.ts", () => {
    expect(upgradeWords("questions", "free").title).toContain(String(FREE_PLAN.questionLimit));
  });

  it("speaks of Pro alone, the one plan sold", () => {
    expect(upgradeWords("score", "free").title).toBe("Your predicted score comes with Pro");
    for (const what of ["questions", "exam", "hardest", "score", "workshops", "parent"] as const) {
      const { title, say } = upgradeWords(what, "free");
      expect(`${title} ${say}`).not.toMatch(/Practice (or|and) Pro|with Practice/);
    }
  });

  it("lists three terms, monthly first, with 3 months chosen", () => {
    expect(TERM_CHOICES).toEqual([
      { value: "month", label: "Monthly" },
      { value: "quarter", label: "3 months" },
      { value: "year", label: "12 months" },
    ]);
    expect(DEFAULT_TERM).toBe("quarter");
    expect(DEFAULT_TERM).toBe(PRO_DEFAULT_TERM);
    expect(TERM_CHOICES.map((c) => c.value)).toEqual(PRO_TERMS.map((t) => t.term));
  });

  it("prices Pro by term from offer.ts", () => {
    expect(proCard("month")).toMatchObject({ price: `$${PRO_PLAN.monthly}`, per: "a month" });
    expect(proCard("quarter")).toMatchObject({
      price: `$${PRO_PLAN.threeMonths}`,
      per: "every 3 months",
    });
    expect(proCard("year")).toMatchObject({ price: `$${PRO_PLAN.year}`, per: "for 12 months" });
    expect(proCard("year").name).toBe(PRO_PLAN.name);
  });

  it("counts Pro's exams from offer.ts", () => {
    expect(proCard("month").lines.join(" ")).toContain(String(QUESTION_BANK.proTests));
  });

  it("sends Pro to checkout with its term", () => {
    expect(checkoutHref("quarter")).toBe("/checkout/start?plan=pro&term=quarter");
    expect(checkoutHref("year")).toBe("/checkout/start?plan=pro&term=year");
  });

  it("sells nothing to a student in a school's class, and names no plan to buy", () => {
    expect(sellsPro({ planId: "free" })).toBe(true);
    expect(sellsPro({ planId: "free", inSchool: true })).toBe(false);
    expect(sellsPro({ planId: "practice", inSchool: true })).toBe(false);
    for (const plan of ["free", "practice"] as const)
      for (const what of [
        "questions",
        "exam",
        "hardest",
        "score",
        "workshops",
        "parent",
        "video",
        "days",
      ] as const) {
        const { title, say } = givenWords("school", what, plan);
        expect(`${title} ${say}`).not.toMatch(/upgrade|comes with|your own|\bPro\b|\$/i);
      }
  });

  it("sells nothing to a student whose Pro comes from an outside tutor, and says plainly what is not included", () => {
    expect(sellsPro({ planId: "practice" })).toBe(true);
    expect(sellsPro({ planId: "practice", proFromTutor: true })).toBe(false);
    expect(giverOf({ proFromTutor: true })).toBe("tutor");
    // a school's class comes first, for one who has both
    expect(giverOf({ inSchool: true, proFromTutor: true })).toBe("school");
    expect(giverOf({})).toBeNull();
    expect(givenWords("tutor", "workshops", "practice")).toEqual({
      title: "Workshops are not included in the plan your tutor provides",
      say: `Your plan includes every practice question, ${QUESTION_BANK.proTests} full-length exams and a parent portal.`,
    });
    for (const what of ["questions", "exam", "hardest", "score", "workshops", "video"] as const) {
      const { title, say } = givenWords("tutor", what, "practice");
      expect(`${title} ${say}`).not.toMatch(/upgrade|comes? with|your own|\bPro\b|school|\$/i);
    }
  });

  it("locks the parent portal on Free and on given Pro by its plan alone, and says who has it", () => {
    expect(isLocked("parent", "free", freeFresh)).toBe(true);
    expect(isLocked("parent", "practice", freeFresh)).toBe(true);
    expect(isLocked("parent", "school", freeFresh)).toBe(true);
    expect(isLocked("parent", "pro", freeFresh)).toBe(false);
    expect(isLocked("parent", "cohort", freeFresh)).toBe(false);
    expect(upgradeWords("parent", "free").title).toBe("A parent portal comes with Pro");
    // they have Pro already
    expect(upgradeWords("parent", "practice").title).toBe(
      "A parent portal comes with your own Pro plan"
    );
    expect(upgradeWords("workshops", "school").title).toBe("Workshops come with your own Pro plan");
  });
});
