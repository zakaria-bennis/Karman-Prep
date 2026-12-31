/*
 * The portal's plan gates, as the student sees them (founder, 2026-11-14): a locked thing says
 * Upgrade when it is tapped. Pro is the one plan a student can buy from the portal (founder,
 * 2026-12-20): Free moves up to Pro. A student whose school or tutor gives them Karman is sold nothing
 * (giverOf). The server still enforces every limit (src/lib/plans, src/lib/assembler/plan-gate.ts); this file only decides what the portal shows as locked and what
 * the Upgrade sheet says. Pure, safe on the client. Every figure comes from
 * src/lib/marketing/offer.ts.
 */
import {
  PRO_DEFAULT_TERM,
  PRO_PLAN,
  PRO_TERMS,
  QUESTION_BANK,
  FREE_PLAN,
  SCHOOL_PLAN,
  formatPrice,
  guaranteeMax,
  type ProTerm,
} from "@/lib/marketing/offer";
import type { PlanId } from "@/lib/plans/catalog";
import { planHasParentPortal } from "@/lib/parent/plan-rule";

/** What a student can bump into: the reason the Upgrade sheet is opened. */
export type Locked =
  /** Free's 50 questions are used. */
  | "questions"
  /** A full-length exam beyond the plan: Free has the placement exam, Pro 20. */
  | "exam"
  /** Level 7 questions (the hardest) are Pro's: Free's set has none here. */
  | "hardest"
  /** Free has no predicted score. */
  | "score"
  /** Workshops are for Pro, Cohort and Private. */
  | "workshops"
  /** A parent portal is for Pro, an outside tutor's included, Cohort and Private (parent/plan-rule.ts). */
  | "parent"
  /** The video lessons (canAccess "explanations:video"). */
  | "video"
  /** Opened from Settings, with nothing locked. */
  | "plan";

export interface Access {
  questionsLeft: number | null;
}

/** Whether a student on `planId` can move up to Pro from the portal: Free can, and so can a student
 *  on the Pro a school or a tutor's code gave them. Nothing is offered beyond Pro. */
export function offersPro(planId: PlanId): boolean {
  return planId === "free" || planId === "practice" || planId === "school";
}

/** Who gives a student Karman, so nothing is sold to them: a school, or the outside tutor whose code they are on. One
 *  exception, the tutor's student at a locked workshop (workshopsWords). */
export type Giver = "school" | "tutor";

/** Who gives this student Karman. One in a school's class is never sold anything, also once the school's time is over
 *  and they are on Free (founder, 2026-12-30); one on an outside tutor's code, while it gives them Pro (founder,
 *  2026-12-31). The rule itself is school/offers.ts. */
export const giverOf = (
  real: { inSchool?: boolean; proFromTutor?: boolean } | null | undefined
): Giver | null => (real?.inSchool ? "school" : real?.proFromTutor ? "tutor" : null);

/** Whether the portal may sell to this student. */
export const sellsPro = (real: {
  planId: PlanId;
  inSchool?: boolean;
  proFromTutor?: boolean;
}): boolean => !giverOf(real) && offersPro(real.planId);

/** Whether this feature is locked for the student, and so opens the Upgrade sheet. */
export function isLocked(what: Locked, planId: PlanId, access: Access): boolean {
  switch (what) {
    case "questions":
      return access.questionsLeft === 0;
    case "exam":
    case "hardest":
    case "video":
      // shown where it happens: the exam list, the practice set and the film read the server's answer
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

/** Pro from a school or a tutor's code: they have Pro already, so the words say "your own". */
const given = (planId: PlanId) => planId === "practice" || planId === "school";

/** The sheet's heading and, where it adds something, one line under it, for each reason. The exam
 *  line depends on the plan the student is on. */
export function upgradeWords(
  what: Locked,
  planId: PlanId,
  /** The free questions this student had. */
  limit: number = FREE_PLAN.questionLimit
): { title: string; say: string } {
  switch (what) {
    case "questions":
      return {
        title: `That's your ${limit} free questions`,
        say: "Keep your streak going with Pro.",
      };
    case "exam":
      return examLimitWords(planId);
    case "hardest":
      return {
        title: "The hardest questions come with Pro",
        say: `Pro adds ${QUESTION_BANK.proExtraCount.toLocaleString("en-US")}+ more questions, level 7 included.`,
      };
    case "score":
      return {
        title: "Your predicted score comes with Pro",
        say: "Two full-length exams, and it shows on Progress.",
      };
    case "workshops":
      return {
        title: given(planId) ? "Workshops come with your own Pro plan" : "Workshops come with Pro",
        say: "Live sessions on the skills students miss most.",
      };
    case "parent":
      return {
        title: given(planId)
          ? "A parent portal comes with your own Pro plan"
          : "A parent portal comes with Pro",
        say: "Your parent can follow your progress from their own account.",
      };
    case "video":
      return {
        title: given(planId)
          ? "Video lessons come with your own Pro plan"
          : "Video lessons come with Pro",
        say: "Watch a skill taught, then practice it.",
      };
    case "plan":
      return { title: "Upgrade", say: "" };
  }
}

/** What a locked thing says to a student whose school or tutor gives them Karman: what it is, and nothing to buy. */
export function givenWords(
  giver: Giver,
  what: Locked | "days",
  planId: PlanId,
  limit: number = SCHOOL_PLAN.newQuestions
): { title: string; say: string } {
  if (giver === "tutor") return tutorWords(what);
  const over = planId === "free";
  const title: Record<Locked | "days", string> = {
    // a task of the study plan after Free's first days (HomeworkBits.tsx)
    days: "The rest of your study plan is not included in the Free plan",
    questions: `You have used your ${limit} free questions`,
    exam: over
      ? "This exam is not included in the Free plan"
      : `Your school's license includes ${QUESTION_BANK.proTests} full-length exams`,
    hardest: "The hardest questions are not included in the Free plan",
    score: "Your predicted score is not included in the Free plan",
    workshops: "Workshops are not included in your school's license",
    parent: "A parent portal is not included in your school's license",
    video: over
      ? "Video lessons are not included in the Free plan"
      : "Video lessons are not included in your school's license",
    plan: "Your school's license",
  };
  return {
    title: title[what],
    say: over
      ? "Your school's Karman license has ended, and your account is on the Free plan. For questions about your access, contact your school's IT department."
      : "For questions about your access, contact your school's IT department.",
  };
}

/** The same on an outside tutor's code, which gives Pro: only what that leaves out is ever locked. */
function tutorWords(what: Locked | "days"): { title: string; say: string } {
  const { proTests } = QUESTION_BANK;
  if (what === "exam")
    return {
      title: `Your plan includes ${proTests} full-length exams`,
      say: "Finish or review one of those first.",
    };
  return {
    title:
      what === "workshops"
        ? "Workshops are not included in the plan your tutor provides"
        : "This is not included in the plan your tutor provides",
    say: `Your plan includes every practice question, ${proTests} full-length exams and a parent portal.`,
  };
}

/** A locked workshop's own sheet (trial/WorkshopsSheet.tsx): the one place where a student on an outside tutor's code
 *  is offered a plan (founder, 2026-12-31). The most points are Private 20's, for a starting score up to 1200. */
export function workshopsWords(
  planId: PlanId,
  giver: Giver | null
): { title: string; say: string } {
  return {
    title:
      giver === "tutor" ? tutorWords("workshops").title : upgradeWords("workshops", planId).title,
    say: `Consider ${giver === "tutor" ? "switching to " : ""}Karman Cohort or private tutoring for workshops and a score guarantee of up to +${guaranteeMax("private")} points.`,
  };
}

/** What the exam list and the server say when an exam is beyond the student's plan. */
export function examLimitWords(planId: PlanId): { title: string; say: string } {
  const { proTests } = QUESTION_BANK;
  if (planId === "free")
    return {
      title: "Full-length exams come with Pro",
      say: `Free includes the placement exam. Pro has ${proTests} full-length exams.`,
    };
  return {
    title: `Pro has ${proTests} full-length exams`,
    say: "Finish or review one of those first.",
  };
}

export type Term = ProTerm;
export const DEFAULT_TERM: Term = PRO_DEFAULT_TERM;

/** The terms Pro is sold on, in the order every picker lists them, with the word on each choice. */
export const TERM_CHOICES: readonly { value: Term; label: string }[] = PRO_TERMS.map((t) => ({
  value: t.term,
  label: t.term === "month" ? "Monthly" : `${t.months} months`,
}));

/** How a term's price reads after the number: "$99 a month", "$199 every 3 months", "$399 for 12
 *  months". The 12-month plan is one payment that does not renew. */
const PER: Readonly<Record<Term, string>> = {
  month: "a month",
  quarter: "every 3 months",
  year: "for 12 months",
};

/** Pro as the sheet shows it: its name, its price for the chosen term, and what it adds. */
export function proCard(term: Term): {
  name: string;
  price: string;
  per: string;
  lines: string[];
} {
  const chosen = PRO_TERMS.find((t) => t.term === term) ?? PRO_TERMS[0];
  return {
    name: PRO_PLAN.name,
    price: formatPrice(chosen.price),
    per: PER[chosen.term],
    lines: [
      `${QUESTION_BANK.verifiedCount} questions`,
      `${QUESTION_BANK.proTests} full-length exams`,
      "Your predicted score",
    ],
  };
}

/** Where Pro's button goes: checkout, which sends a signed-in student straight to payment. */
export const checkoutHref = (term: Term) => `/checkout/start?plan=${PRO_PLAN.id}&term=${term}`;
