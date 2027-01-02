// ============================================================
// recommendPlan: picks the Karman plan that fits a student from the plan-finder's answers. Plan names,
// prices and facts all come from src/lib/marketing/offer.ts.
//
// How it decides (founder, 2026-11-14: the cohort is the plan most students belong in; private tutoring
// only when there is no other way to the goal; founder, 2026-12-20: Pro is the one self-study plan, so
// Practice is never recommended):
//
//   1. Already at 1500 or higher (INTAKE in offer.ts): the few weak spots left are what Pro's study plan
//      finds (founder, 2026-12-22: a high score is no reason to turn a student away). The SAT under four
//      weeks away: a program could not finish, so the answer is Pro too.
//   2. Private tutoring, only when the cohort cannot get the student there:
//        - the SAT comes before a cohort could finish, and there are real points to gain;
//        - the gap is 300 points or more;
//        - prep was tried before, the score did not improve, the student needs questions walked
//          through, and the gap is 150 or more.
//      20 hours when the gap is 200 or more, otherwise 10.
//   3. The platform alone, for a student who sticks to a plan alone, learns from written explanations
//      and has fewer than 150 points to gain.
//   4. Everyone else: the cohort.
//
//   The platform alone is always Pro, priced and linked at the term chosen for a family until they
//   pick another (PRO_DEFAULT_TERM in offer.ts).
// ============================================================

import {
  INTAKE,
  MARCH_PROGRAM,
  PRIVATE_PACKAGES,
  PRO_DEFAULT_TERM,
  PRO_PLAN,
  formatPrice,
  type PlanId,
} from "@/lib/marketing/offer";
import { findStripePrice, priceLabel } from "@/lib/integrations/stripe/prices";

export type Independence = "on_my_own" | "with_checkins" | "needs_structure";
/** What happens when the student misses an SAT question. */
export type LearningPace = "quick" | "average" | "slower";
export type PriorPrepResult = "first_time" | "worked" | "didnt_move";

/** Plans the plan-finder can recommend. Free, School and Tutor affiliate never are. */
export type RecommendedPlanId = Extract<PlanId, "pro" | "cohort" | "private-10" | "private-20">;

export interface RecommendationInput {
  /** Weeks until the student's planned SAT, or null when no date is picked yet. */
  weeksToTest: number | null;
  /** False when no cohort still on sale ends by that SAT, whatever the weeks say. */
  cohortInTime?: boolean;
  /** Goal SAT score (400-1600). */
  goalScore: number;
  /** Most recent SAT total, or null if they haven't taken it (treated as 1000). */
  baselineScore: number | null;
  /** Study hours a week the student can give. */
  hoursPerWeek: number;
  /** How the student studies best. */
  independence: Independence;
  /** What happens when the student misses a question. */
  pace: LearningPace;
  /** Prior SAT prep and how it went. */
  priorPrep: PriorPrepResult;
}

export interface Recommendation {
  planId: RecommendedPlanId;
  /** The plan, named in one line. */
  headline: string;
  /** One or two short sentences: why this plan, from the student's own answers. */
  why: string;
  /** The answers the decision turned on. Three at most. */
  signals: string[];
  /** The next plan down or across, in one line. */
  alsoConsidered?: { planId: RecommendedPlanId; reason: string };
}

/** Baseline assumed when the student hasn't taken the SAT. */
const DEFAULT_BASELINE = 1000;
/** At this gap or more, the cohort alone is not enough: private tutoring. */
export const PRIVATE_GAP = 300;
/** At this gap or more, private tutoring is the 20-hour package. */
export const LONG_PACKAGE_GAP = 200;
/** Under this gap, a student who studies well alone can use the platform alone. */
export const SELF_STUDY_GAP = 150;
/** Under this gap there is nothing for a tutor to rush: the platform is enough before a near SAT. */
const SMALL_GAP = 80;

export interface PlanSummary {
  name: string;
  /** The real price from offer.ts, in words. */
  price: string;
  /** The next step: checkout for Pro and Private, or the cohort's reservation. */
  href: string;
  /** The button's words. */
  action: string;
}

function privatePackage(id: "private-10" | "private-20") {
  const pkg = PRIVATE_PACKAGES.find((p) => p.id === id);
  if (!pkg) throw new Error(`offer.ts has no private package ${id}`);
  return pkg;
}

/** Pro's price at the default term, in words: "$199 every 3 months". */
function proPrice(): string {
  const spec = findStripePrice(PRO_PLAN.id, PRO_DEFAULT_TERM);
  if (!spec) throw new Error(`Pro has no price for the ${PRO_DEFAULT_TERM} term`);
  return priceLabel(spec);
}

export function planSummary(planId: RecommendedPlanId): PlanSummary {
  switch (planId) {
    case "pro":
      return {
        name: PRO_PLAN.name,
        price: proPrice(),
        href: `/checkout/start?plan=${PRO_PLAN.id}&term=${PRO_DEFAULT_TERM}`,
        action: `Start ${PRO_PLAN.name}`,
      };
    case "cohort":
      return {
        name: MARCH_PROGRAM.planName,
        price: formatPrice(MARCH_PROGRAM.price),
        href: "/reserve",
        action: "Reserve a seat",
      };
    case "private-10":
    case "private-20": {
      const pkg = privatePackage(planId);
      return {
        name: pkg.name,
        price: `${formatPrice(pkg.price)} for ${pkg.hours} hours`,
        href: `/checkout/start?plan=${pkg.id}`,
        action: `Buy ${pkg.name}`,
      };
    }
  }
}

const gapOf = (input: RecommendationInput) =>
  Math.max(0, input.goalScore - (input.baselineScore ?? DEFAULT_BASELINE));

/** The two facts shown back with the plan, and only these (founder, 2026-11-25): how many points
 *  there are to gain, and how many weeks until the SAT. */
function signalsOf(input: RecommendationInput, gap: number): string[] {
  const w = input.weeksToTest;
  return [
    gap > 0 ? `${gap} points to gain` : null,
    w != null ? `${w} ${w === 1 ? "week" : "weeks"} until your SAT` : null,
  ].filter((s): s is string => s !== null);
}

export function recommendPlan(input: RecommendationInput): Recommendation {
  const gap = gapOf(input);
  const weeks = input.weeksToTest;
  const signals = signalsOf(input, gap);

  // 1. a high start, or an SAT too close for a program
  if (input.baselineScore != null && input.baselineScore >= INTAKE.scoreFrom)
    return selfPaced(
      signals,
      `You're already at ${input.baselineScore}. What's left is a few small weaknesses, and Pro's study plan finds them.`
    );
  if (weeks != null && weeks < INTAKE.minWeeks)
    return selfPaced(
      signals,
      `Your SAT is under ${INTAKE.minWeeks} weeks away, so a program isn't worth your money.`
    );

  // 2. private tutoring, only when the cohort cannot get the student there
  const short = weeks != null && weeks < MARCH_PROGRAM.weeks;
  const tooSoon = short || (weeks != null && input.cohortInTime === false);
  const stuck =
    input.priorPrep === "didnt_move" && input.pace === "slower" && gap >= SELF_STUDY_GAP;
  const reason =
    tooSoon && gap >= SMALL_GAP
      ? short
        ? `Your SAT is ${weeks} weeks away, and the cohort takes ${MARCH_PROGRAM.weeks}.`
        : `Your SAT is ${weeks} weeks away, too soon for a cohort.`
      : gap >= PRIVATE_GAP
        ? `${gap} points is more than the cohort guarantees.`
        : stuck
          ? "Prep didn't work before, so a class is not the fix."
          : null;
  if (reason)
    return tutoring(gap >= LONG_PACKAGE_GAP ? "private-20" : "private-10", signals, reason);
  if (tooSoon) return selfPaced(signals, `Your SAT is ${weeks} weeks away, too soon for a cohort.`);

  // 3. the platform alone
  if (input.independence === "on_my_own" && input.pace !== "slower" && gap < SELF_STUDY_GAP)
    return selfPaced(signals, "You study well alone, so you don't need live classes.");

  // 4. the cohort
  return {
    planId: "cohort",
    headline: `The ${MARCH_PROGRAM.planName}`,
    why: `${MARCH_PROGRAM.totalClasses} live classes over ${MARCH_PROGRAM.weeks} weeks, with at most ${MARCH_PROGRAM.paidSeats} students at your score level. Everything in ${PRO_PLAN.name} is included.`,
    signals,
    alsoConsidered: {
      planId: "pro",
      reason: `${proPrice()}, with no live classes.`,
    },
  };
}

/** The platform alone, which is Pro. */
function selfPaced(signals: string[], opener: string): Recommendation {
  return {
    planId: "pro",
    headline: PRO_PLAN.name,
    why: `${opener} ${PRO_PLAN.name} opens every question, with full-length practice tests.`,
    signals,
    alsoConsidered: {
      planId: "cohort",
      reason: `${formatPrice(MARCH_PROGRAM.price)}. ${MARCH_PROGRAM.totalClasses} live classes, if you want a teacher.`,
    },
  };
}

function tutoring(
  planId: "private-10" | "private-20",
  signals: string[],
  reason: string
): Recommendation {
  const pkg = privatePackage(planId);
  return {
    planId,
    headline: pkg.name,
    why: `${reason} ${pkg.hours} hours with a tutor working one-on-one with you around your schedule is the best way to get you to your goal.`,
    signals,
    alsoConsidered: {
      planId: "cohort",
      reason: `${formatPrice(MARCH_PROGRAM.price)}. ${MARCH_PROGRAM.totalClasses} live classes in a small group.`,
    },
  };
}
