// ============================================================
// What each plan opens on the platform. Built from the plan facts
// in src/lib/marketing/offer.ts (founder's plan table, 2026-11-08),
// so a change there changes access here. Pure data, safe anywhere.
// ============================================================

import {
  FREE_PLAN,
  MARCH_PROGRAM,
  PLAN_IDS,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  QUESTION_BANK,
  SCHOOL_PLAN,
  TUTOR_AFFILIATE_PLAN,
  type PlanId,
} from "@/lib/marketing/offer";

export { PLAN_IDS, type PlanId };

/** `core` = the fixed set Free reads, difficulty 1 to 6. `mastery` = every question, difficulty 7 included. */
export type QuestionPool = "core" | "mastery";
export type ExplanationType = "written" | "video";

export interface PlanEntitlements {
  /** The widest question pool the plan opens. */
  pool: QuestionPool;
  /** Explanation types the plan shows, in display order. */
  explanations: readonly ExplanationType[];
  /** Distinct questions the user may ever answer; null = no limit. */
  questionLimit: number | null;
  /** Numbered full-length exams the plan opens: the first this many in exam order (exams 1 to 20 are
   *  taken in order; src/lib/exams/plan-exams.ts). The placement exam is outside the count and open on
   *  every plan. null = every exam. */
  fullLengthTestLimit: number | null;
  /** Admin rights over the students who redeemed the user's affiliate code. */
  tutorAdmin: boolean;
  /** How many students the user may sponsor at once (tutor-affiliate only). */
  maxSponsoredStudents?: number;
}

/** Plans Stripe bills as a subscription (rows in `public.subscriptions`). "practice" is not among them:
 *  it is the Pro a school or a tutor's code gives (GIVEN_PRO), never sold. */
export const SUBSCRIPTION_PLAN_IDS = ["pro", "tutor-affiliate"] as const;
export type SubscriptionPlanId = (typeof SUBSCRIPTION_PLAN_IDS)[number];

/** Plans bought with one payment. They become a `purchase` grant. */
export const ONE_TIME_PLAN_IDS = [
  MARCH_PROGRAM.planId,
  ...PRIVATE_PACKAGES.map((pkg) => pkg.id),
] as const satisfies readonly PlanId[];
export type OneTimePlanId = (typeof ONE_TIME_PLAN_IDS)[number];

/** Plans a row in `public.plan_grants` may hold (matches the table's check constraint). */
export const GRANT_PLAN_IDS = ["practice", "pro", ...ONE_TIME_PLAN_IDS] as const;
export type GrantPlanId = (typeof GRANT_PLAN_IDS)[number];

/** Highest difficulty in the core pool: the fixed set reaches level 6 (founder,
 *  2026-11-13: every level 7 question is Pro's), and core plans read only that set
 *  (`usesPracticeSet`). Difficulty runs 1 to 7. */
export const CORE_MAX_DIFFICULTY = 6;
export const MAX_DIFFICULTY = 7;

/** Pro may show video explanations as well as written ones, once there are any. */
const pro: PlanEntitlements = {
  pool: PRO_PLAN.pool,
  explanations: ["written", PRO_PLAN.explanations],
  questionLimit: null,
  fullLengthTestLimit: QUESTION_BANK.proTests,
  tutorAdmin: false,
};

/** The cohort and the private packages: Pro, with every exam (as before Pro's exam limit, founder
 *  2026-11-29). */
const proAllExams: PlanEntitlements = { ...pro, fullLengthTestLimit: null };

/** Pro from a school or a tutor's code opens the same questions and exams. What it leaves out (workshops,
 *  the guarantee and, from a school, the parent portal) is gated where each of those lives, by plan id (GIVEN_PRO). */
const practice: PlanEntitlements = pro;

/** The plan a school or a tutor-affiliate code gives each student. */
const STUDENT_PLAN = { practice, pro } as const;

/** Every plan's platform access. */
export const PLAN_ENTITLEMENTS: Readonly<Record<PlanId, PlanEntitlements>> = {
  free: {
    pool: "core",
    explanations: ["written"],
    questionLimit: FREE_PLAN.questionLimit,
    // Free's one full-length exam (FREE_PLAN.fullLengthTests) is the placement exam, which every plan
    // has outside the count, so Free opens none of the numbered exams.
    fullLengthTestLimit: FREE_PLAN.fullLengthTests - 1,
    tutorAdmin: false,
  },
  practice,
  pro,
  // Decision (2026-11-08): the cohort and both private packages include Pro.
  cohort: proAllExams,
  "private-10": proAllExams,
  "private-20": proAllExams,
  // A school buys each student Pro, without the extras (GIVEN_PRO).
  school: STUDENT_PLAN[SCHOOL_PLAN.studentPlan],
  // Decision (2026-11-08): the tutor gets Pro for themselves, plus admin rights
  // over the students who redeem their code.
  "tutor-affiliate": {
    ...pro,
    tutorAdmin: true,
    maxSponsoredStudents: TUTOR_AFFILIATE_PLAN.maxStudents,
  },
};

/** free 0 < practice (Pro from a school or tutor) and school 1 < pro, cohort, private and tutor-affiliate 2. */
const RANK: Readonly<Record<PlanId, number>> = {
  free: 0,
  practice: 1,
  school: 1,
  pro: 2,
  cohort: 2,
  "private-10": 2,
  "private-20": 2,
  "tutor-affiliate": 2,
};

/** Breaks ties between plans of the same rank: the plan that adds more comes first. The Cohort comes
 *  before the private packages. A Cohort student cannot buy Private hours (founder, 2026-12-02;
 *  src/lib/checkout/for-student.ts), but if both are ever held the student stays Cohort: the class,
 *  its chat, its menu and its guarantee. */
const TIE_ORDER: readonly PlanId[] = [
  "tutor-affiliate",
  "cohort",
  "private-20",
  "private-10",
  "pro",
  "practice",
  "school",
  "free",
];

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && (PLAN_IDS as readonly string[]).includes(value);
}

/** How generous a plan's platform access is: 0 (free), 1 (Pro from a school or tutor), 2 (a family's own Pro, and up). */
export function planRank(planId: PlanId): number {
  return RANK[planId];
}

/** Sort comparator: the most generous plan first. */
export function compareGenerosity(a: PlanId, b: PlanId): number {
  return RANK[b] - RANK[a] || TIE_ORDER.indexOf(a) - TIE_ORDER.indexOf(b);
}

/** The most generous plan in the list; "free" for an empty list. */
export function mostGenerous(planIds: readonly PlanId[]): PlanId {
  return [...planIds].sort(compareGenerosity)[0] ?? "free";
}

const unlimitedOrMax = (limits: (number | null)[]): number | null =>
  limits.some((limit) => limit === null) ? null : Math.max(...(limits as number[]));

/**
 * Union of several plans' access: the wider pool, every explanation type, the
 * higher limit (no limit beats any number) and any tutor rights. Always
 * includes the free plan, which everyone holds.
 */
export function mergeEntitlements(planIds: readonly PlanId[]): PlanEntitlements {
  const all = ["free" as const, ...planIds].map((id) => PLAN_ENTITLEMENTS[id]);
  const sponsored = all.flatMap((e) =>
    e.maxSponsoredStudents === undefined ? [] : [e.maxSponsoredStudents]
  );
  const types = new Set(all.flatMap((e) => e.explanations));
  return {
    pool: all.some((e) => e.pool === "mastery") ? "mastery" : "core",
    explanations: (["written", "video"] as const).filter((type) => types.has(type)),
    questionLimit: unlimitedOrMax(all.map((e) => e.questionLimit)),
    fullLengthTestLimit: unlimitedOrMax(all.map((e) => e.fullLengthTestLimit)),
    tutorAdmin: all.some((e) => e.tutorAdmin),
    ...(sponsored.length ? { maxSponsoredStudents: Math.max(...sponsored) } : {}),
  };
}
