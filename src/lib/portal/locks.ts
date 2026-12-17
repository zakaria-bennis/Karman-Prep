/*
 * The portal's plan gates, as the student sees them (founder, 2026-11-14): Free sees Practice
 * features locked, Practice sees Pro features locked, and a locked thing says Upgrade when it is
 * tapped. The server still enforces every limit (src/lib/plans, src/lib/assembler/plan-gate.ts); this
 * file only decides what the portal shows as locked and which plans the Upgrade sheet offers.
 * Pure, safe on the client. Every figure comes from src/lib/marketing/offer.ts.
 */
import {
  PRACTICE_PLAN,
  PRO_PLAN,
  QUESTION_BANK,
  FREE_PLAN,
  formatPrice,
} from "@/lib/marketing/offer";
import type { PlanId } from "@/lib/plans/catalog";
import { planHasParentPortal } from "@/lib/parent/plan-rule";

/** What a student can bump into: the reason the Upgrade sheet is opened. */
export type Locked =
  /** Free's 100 questions are used. */
  | "questions"
  /** A full-length exam beyond the plan: Free has the placement exam, Practice 5, Pro 20. */
  | "exam"
  /** Level 7 questions (the hardest) are Pro's: a core plan's practice set has none here. */
  | "hardest"
  /** Free has no predicted score. */
  | "score"
  /** Workshops are for Pro, Cohort and Private. */
  | "workshops"
  /** A parent portal is for Pro, Cohort and Private (founder, 2026-12-05). */
  | "parent"
  /** Opened from Settings, with nothing locked. */
  | "plan";

export type UpgradeTo = "practice" | "pro";

export interface Access {
  questionsLeft: number | null;
}

/** The plans a student on `planId` can move up to from the portal: Free to Practice or Pro, a
 *  Practice plan (bought or from a school) to Pro, nothing beyond Pro. Only plans that open what was
 *  tapped are offered: Workshops and the hardest questions come with Pro, so Practice is never
 *  offered for them. */
export function upgradesFor(planId: PlanId, why?: Locked | null): UpgradeTo[] {
  if (planId === "free")
    return why === "workshops" || why === "hardest" || why === "parent"
      ? ["pro"]
      : ["practice", "pro"];
  if (planId === "practice" || planId === "school") return ["pro"];
  return [];
}

/** Whether this feature is locked for the student, and so opens the Upgrade sheet. */
export function isLocked(what: Locked, planId: PlanId, access: Access): boolean {
  switch (what) {
    case "questions":
      return access.questionsLeft === 0;
    case "exam":
    case "hardest":
      // shown where it happens: the exam list and the practice set read the server's answer
      return false;
    case "score":
      return planId === "free";
    case "workshops":
      return planId === "free" || planId === "practice" || planId === "school";
    case "parent":
      return !planHasParentPortal(planId);
    case "plan":
      return false;
  }
}

/** The sheet's heading and, where it adds something, one line under it, for each reason. */
export function upgradeWords(
  what: Locked,
  offers: readonly UpgradeTo[]
): { title: string; say: string } {
  const both = offers.length > 1;
  const with_ = both ? "Practice or Pro" : "Pro";
  switch (what) {
    case "questions":
      return {
        title: `That's your ${FREE_PLAN.questionLimit} free questions`,
        say: `Keep your streak going with ${with_}.`,
      };
    case "exam":
      return both ? examLimitWords("free") : examLimitWords("practice");
    case "hardest":
      return {
        title: "The hardest questions come with Pro",
        say: `Pro adds ${QUESTION_BANK.proExtraCount.toLocaleString("en-US")}+ more questions, level 7 included.`,
      };
    case "score":
      return {
        title: `Your predicted score comes with ${with_}`,
        say: "Two full-length exams, and it shows on Progress.",
      };
    case "workshops":
      return {
        title: "Workshops come with Pro",
        say: "Live sessions on the skills students miss most.",
      };
    case "parent":
      return {
        title: "A parent portal comes with Pro",
        say: "Your parent can follow your progress from their own account.",
      };
    case "plan":
      return { title: "Upgrade", say: "" };
  }
}

/** What the exam list and the server say when an exam is beyond the student's plan. */
export function examLimitWords(planId: PlanId): { title: string; say: string } {
  const { practiceTests, proTests } = QUESTION_BANK;
  if (planId === "free")
    return {
      title: "Full-length exams come with Practice or Pro",
      say: `Free includes the placement exam. Practice has ${practiceTests} full-length exams, Pro has ${proTests}.`,
    };
  return {
    title: `Exams ${practiceTests + 1} to ${proTests} come with Pro`,
    say: `Practice includes ${practiceTests} full-length exams. Pro has ${proTests}.`,
  };
}

export type Term = "month" | "quarter";

/** One plan as the sheet shows it: its name, its price for the chosen term, and what it adds. */
export function planCard(
  to: UpgradeTo,
  term: Term
): {
  name: string;
  price: string;
  per: string;
  lines: string[];
} {
  const plan = to === "pro" ? PRO_PLAN : PRACTICE_PLAN;
  const lines =
    to === "pro"
      ? [
          `${QUESTION_BANK.verifiedCount} questions, the hardest included`,
          "Video explanations as they're recorded",
          `${QUESTION_BANK.proTests} full-length exams`,
          "Your predicted score",
        ]
      : [
          `${QUESTION_BANK.practiceCount.toLocaleString("en-US")} questions`,
          "Written explanations",
          `${QUESTION_BANK.practiceTests} full-length exams`,
          "Your predicted score",
        ];
  return {
    name: plan.name,
    price: formatPrice(term === "month" ? plan.monthly : plan.threeMonths),
    per: term === "month" ? "a month" : "for 3 months",
    lines,
  };
}

/** Where a plan's button goes: checkout, which sends a signed-in student straight to payment. */
export const checkoutHref = (to: UpgradeTo, term: Term) =>
  `/checkout/start?plan=${to}&term=${term}`;
