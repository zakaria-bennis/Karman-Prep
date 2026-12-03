import { describe, expect, it } from "vitest";
import {
  FREE_PLAN,
  PLAN_IDS,
  PRACTICE_PLAN,
  PRO_PLAN,
  QUESTION_BANK,
  TUTOR_AFFILIATE_PLAN,
  type PlanId,
} from "@/lib/marketing/offer";
import {
  canAccess,
  canSeeQuestion,
  challengeSubjectsOpen,
  difficultyRangeFor,
  explanationTypes,
  poolFor,
  questionsLeft,
  servedMaxDifficulty,
  usesPracticeSet,
  type PlanUsage,
} from "./access";
import {
  PLAN_ENTITLEMENTS,
  mergeEntitlements,
  mostGenerous,
  planRank,
  type PlanEntitlements,
} from "./catalog";

const plan = (id: PlanId) => ({ entitlements: PLAN_ENTITLEMENTS[id] });
const usage = (questionsAnswered: number): PlanUsage => ({ questionsAnswered });

const PRO_LEVEL = {
  pool: "mastery",
  explanations: ["written", "video"],
  questionLimit: null,
  fullLengthTestLimit: 20,
  tutorAdmin: false,
} satisfies PlanEntitlements;
const TAUGHT = { ...PRO_LEVEL, fullLengthTestLimit: null } satisfies PlanEntitlements;
const PRACTICE_LEVEL = {
  pool: "core",
  explanations: ["written"],
  questionLimit: null,
  fullLengthTestLimit: 5,
  tutorAdmin: false,
} satisfies PlanEntitlements;

describe("plan catalog", () => {
  it.each<[PlanId, PlanEntitlements]>([
    [
      "free",
      {
        pool: "core",
        explanations: ["written"],
        questionLimit: 100,
        // its one exam is the placement exam, outside the count
        fullLengthTestLimit: 0,
        tutorAdmin: false,
      },
    ],
    ["practice", PRACTICE_LEVEL],
    ["pro", PRO_LEVEL],
    ["cohort", TAUGHT],
    ["private-10", TAUGHT],
    ["private-20", TAUGHT],
    ["school", PRACTICE_LEVEL],
    ["tutor-affiliate", { ...PRO_LEVEL, tutorAdmin: true, maxSponsoredStudents: 40 }],
  ])("%s opens the right pool, explanations and limits", (id, expected) => {
    expect(PLAN_ENTITLEMENTS[id]).toEqual(expected);
  });

  it("covers every plan id in offer.ts", () => {
    expect(Object.keys(PLAN_ENTITLEMENTS).sort()).toEqual([...PLAN_IDS].sort());
  });

  it("reads its numbers from offer.ts", () => {
    expect(PLAN_ENTITLEMENTS.free.questionLimit).toBe(FREE_PLAN.questionLimit);
    // Free's one full-length exam is the placement exam, which is outside every plan's count
    expect(PLAN_ENTITLEMENTS.free.fullLengthTestLimit).toBe(FREE_PLAN.fullLengthTests - 1);
    expect(PLAN_ENTITLEMENTS.practice.fullLengthTestLimit).toBe(QUESTION_BANK.practiceTests);
    expect(PLAN_ENTITLEMENTS.school.fullLengthTestLimit).toBe(QUESTION_BANK.practiceTests);
    expect(PLAN_ENTITLEMENTS.pro.fullLengthTestLimit).toBe(QUESTION_BANK.proTests);
    expect(PLAN_ENTITLEMENTS.practice.pool).toBe(PRACTICE_PLAN.pool);
    expect(PLAN_ENTITLEMENTS.pro.pool).toBe(PRO_PLAN.pool);
    expect(PLAN_ENTITLEMENTS["tutor-affiliate"].maxSponsoredStudents).toBe(
      TUTOR_AFFILIATE_PLAN.maxStudents
    );
  });

  it("ranks free below practice and school, below every pro-level plan", () => {
    expect(planRank("free")).toBeLessThan(planRank("practice"));
    expect(planRank("practice")).toBe(planRank("school"));
    for (const id of ["pro", "cohort", "private-10", "private-20", "tutor-affiliate"] as const) {
      expect(planRank(id)).toBeGreaterThan(planRank("practice"));
    }
  });

  it("picks the most generous plan", () => {
    expect(mostGenerous([])).toBe("free");
    expect(mostGenerous(["practice", "pro"])).toBe("pro");
    expect(mostGenerous(["school", "free"])).toBe("school");
    expect(mostGenerous(["pro", "tutor-affiliate"])).toBe("tutor-affiliate");
    expect(mostGenerous(["practice", "cohort", "school"])).toBe("cohort");
    // hours bought on top never relabel a Cohort student
    expect(mostGenerous(["private-10", "cohort"])).toBe("cohort");
    expect(mostGenerous(["private-20", "cohort"])).toBe("cohort");
    expect(mostGenerous(["pro", "private-10"])).toBe("private-10");
  });

  it("merges plans into the union of their access", () => {
    expect(mergeEntitlements([])).toEqual(PLAN_ENTITLEMENTS.free);
    expect(mergeEntitlements(["practice"])).toEqual(PRACTICE_LEVEL);
    expect(mergeEntitlements(["practice", "tutor-affiliate"])).toEqual(
      PLAN_ENTITLEMENTS["tutor-affiliate"]
    );
    // the higher exam limit wins, and no limit beats any number
    expect(mergeEntitlements(["practice", "pro"]).fullLengthTestLimit).toBe(20);
    expect(mergeEntitlements(["pro", "cohort"]).fullLengthTestLimit).toBeNull();
  });
});

describe("poolFor", () => {
  it.each([1, 2, 3, 4, 5, 6])("difficulty %i is core", (level) => {
    expect(poolFor(level)).toBe("core");
  });

  it.each([7])("difficulty %i is mastery", (level) => {
    expect(poolFor(level)).toBe("mastery");
  });

  it("reads numeric strings and legacy labels", () => {
    expect(poolFor("7")).toBe("mastery");
    expect(poolFor(" 3 ")).toBe("core");
    // the old "mastery" label reads as level 6, which the Practice set now reaches
    expect(poolFor("mastery")).toBe("core");
    expect(poolFor("advanced")).toBe("core");
    expect(poolFor("foundational")).toBe("core");
  });

  it.each([0, 8, 5.5, -1, Number.NaN, null, undefined, "hard", "", {}])(
    "treats an unreadable difficulty (%s) as mastery",
    (value) => {
      expect(poolFor(value)).toBe("mastery");
    }
  );
});

describe("canAccess", () => {
  it("lets a free user start question 100 but not question 101", () => {
    expect(canAccess(plan("free"), "question:new", usage(99))).toBe(true);
    expect(canAccess(plan("free"), "question:new", usage(100))).toBe(false);
  });

  it("refuses new questions on Free when usage is missing", () => {
    expect(canAccess(plan("free"), "question:new")).toBe(false);
  });

  it("has no question limit on paid plans, even without usage", () => {
    for (const id of PLAN_IDS.filter((planId) => planId !== "free")) {
      expect(canAccess(plan(id), "question:new")).toBe(true);
    }
  });

  it("opens the mastery pool and video explanations at pro level only", () => {
    for (const id of PLAN_IDS) {
      const proLevel = planRank(id) === 2;
      expect(canAccess(plan(id), "pool:core")).toBe(true);
      expect(canAccess(plan(id), "explanations:written")).toBe(true);
      expect(canAccess(plan(id), "pool:mastery")).toBe(proLevel);
      expect(canAccess(plan(id), "explanations:video")).toBe(proLevel);
    }
  });

  it("gives tutor-admin rights to the tutor-affiliate plan only", () => {
    for (const id of PLAN_IDS) {
      expect(canAccess(plan(id), "tutor-admin")).toBe(id === "tutor-affiliate");
    }
  });
});

describe("canSeeQuestion", () => {
  it("applies the free limit to new questions only", () => {
    expect(canSeeQuestion(plan("free"), 3, usage(99))).toBe(true);
    expect(canSeeQuestion(plan("free"), 3, usage(100))).toBe(false);
    expect(canSeeQuestion(plan("free"), 3, usage(100), { alreadyAnswered: true })).toBe(true);
  });

  it("keeps the mastery pool closed below pro level", () => {
    expect(canSeeQuestion(plan("free"), 7, usage(0))).toBe(false);
    expect(canSeeQuestion(plan("practice"), 7)).toBe(false);
    expect(canSeeQuestion(plan("school"), 7, undefined, { alreadyAnswered: true })).toBe(false);
    expect(canSeeQuestion(plan("practice"), 6)).toBe(true);
  });

  it("opens every question at pro level", () => {
    for (const id of ["pro", "cohort", "private-10", "private-20", "tutor-affiliate"] as const) {
      expect(canSeeQuestion(plan(id), 7)).toBe(true);
      expect(canSeeQuestion(plan(id), "mastery")).toBe(true);
    }
  });
});

describe("level 7 is Pro's (founder, 2026-11-29)", () => {
  it("reads only the Practice set, levels 1 to 6, on Free, Practice and a school seat", () => {
    for (const id of ["free", "practice", "school"] as const) {
      expect(usesPracticeSet(plan(id))).toBe(true);
      expect(difficultyRangeFor(plan(id)).maximumDifficulty).toBe(6);
    }
    for (const id of ["pro", "cohort", "private-10", "private-20", "tutor-affiliate"] as const) {
      expect(usesPracticeSet(plan(id))).toBe(false);
      expect(difficultyRangeFor(plan(id)).maximumDifficulty).toBe(7);
    }
  });

  it("caps a core plan's read at level 6 whatever a caller asks for", () => {
    expect(servedMaxDifficulty(7, true)).toBe(6);
    expect(servedMaxDifficulty(4, true)).toBe(4);
    expect(servedMaxDifficulty(7, false)).toBe(7);
  });

  it("never opens level 7 to a core plan, even a skill with nothing easier", () => {
    expect(canSeeQuestion(plan("practice"), 7)).toBe(false);
    expect(canSeeQuestion(plan("school"), "7")).toBe(false);
    expect(canSeeQuestion(plan("free"), 7, usage(10))).toBe(false);
  });
});

describe("explanations, ranges and counts", () => {
  it("lists explanation types in display order", () => {
    expect(explanationTypes(plan("practice"))).toEqual(["written"]);
    expect(explanationTypes(plan("cohort"))).toEqual(["written", "video"]);
  });

  it("returns a copy, so callers cannot change the catalog", () => {
    explanationTypes(plan("practice")).push("video");
    expect(PLAN_ENTITLEMENTS.practice.explanations).toEqual(["written"]);
  });

  it("gives the difficulty range to query", () => {
    expect(difficultyRangeFor(plan("free"))).toEqual({
      minimumDifficulty: 1,
      maximumDifficulty: 6,
    });
    expect(difficultyRangeFor(plan("pro"))).toEqual({ minimumDifficulty: 1, maximumDifficulty: 7 });
  });

  it("counts the questions a free user has left", () => {
    expect(questionsLeft(plan("free"), usage(37))).toBe(63);
    expect(questionsLeft(plan("free"), usage(120))).toBe(0);
    expect(questionsLeft(plan("practice"), usage(120))).toBeNull();
  });
});

describe("the daily challenge", () => {
  it("is free on every plan: both subjects stay open until each is answered", () => {
    expect(challengeSubjectsOpen([])).toEqual(["math", "reading"]);
    expect(challengeSubjectsOpen(["math"])).toEqual(["reading"]);
    expect(challengeSubjectsOpen(["reading"])).toEqual(["math"]);
    expect(challengeSubjectsOpen(["math", "reading"])).toEqual([]);
  });

  it("ignores subjects it does not know", () => {
    expect(challengeSubjectsOpen(["history"])).toEqual(["math", "reading"]);
  });
});
