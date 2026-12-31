// The shapes the plan rules read and write, and the data source they go through.
// Kept apart from resolve.ts so the Supabase adapter can share them without a cycle.

import type { EndedPlan } from "@/lib/portal/plan-word";
import { PRO_TRIAL, type PlanId } from "@/lib/marketing/offer";
import type { PlanAccess } from "./access";
import type { SatDateMove } from "./access-date";
import type { GrantPlanId, PlanEntitlements } from "./catalog";
import type { DepositSeats } from "./cohort-opening";
import type { CohortSats } from "./cohort-sat";
import type { FreeStart } from "./free-start";
import type { TesterPlanId } from "./tester";

export const GRANT_SOURCES = ["purchase", "school", "tutor-affiliate", "admin"] as const;
export type GrantSource = (typeof GRANT_SOURCES)[number];

/** A `public.subscriptions` row, as the rules need it. */
export interface SubscriptionRecord {
  userId: string;
  /** Raw `plan_id`; anything outside SUBSCRIPTION_PLAN_IDS is ignored. */
  planId: string | null;
  status: string;
  currentPeriodEnd: string | null;
  createdAt?: string | null;
  trialEnd?: string | null;
  canceledAt?: string | null;
  stripeSubscriptionId: string;
}

/** A `public.plan_grants` row. */
export interface PlanGrant {
  id: string;
  userId: string;
  planId: GrantPlanId;
  source: GrantSource;
  sourceRef: string | null;
  sponsorUserId: string | null;
  startsAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export type GrantTerms = Pick<PlanGrant, "planId" | "sponsorUserId" | "startsAt" | "expiresAt">;
export type NewPlanGrant = GrantTerms & { userId: string; source: GrantSource; sourceRef: string };
export type GrantMatch =
  | { grantId: string }
  | { source: GrantSource; sourceRef: string; userId: string };

/** Everything the rules read or write. `supabasePlanDataSource()` is the real one. */
export interface PlanDataSource {
  /** Every subscription row, any status, for these users. */
  subscriptions(userIds: readonly string[]): Promise<SubscriptionRecord[]>;
  /** The user's unrevoked grants. */
  grants(userId: string): Promise<PlanGrant[]>;
  /** Every grant the user was given, the revoked ones too (class-seat.ts). */
  everyGrant?(userId: string): Promise<PlanGrant[]>;
  /** Unrevoked tutor-affiliate grants this tutor pays for. */
  sponsoredGrants(sponsorUserId: string): Promise<PlanGrant[]>;
  /** Insert unless (source, sourceRef, userId) exists; returns the stored row either way. */
  insertGrant(grant: NewPlanGrant): Promise<{ grant: PlanGrant; created: boolean }>;
  /** Clear revoked_at on a grant and give it new terms. */
  restoreGrant(id: string, terms: GrantTerms): Promise<PlanGrant>;
  /** Set revoked_at on the matching unrevoked grants; returns how many. */
  revokeGrants(match: GrantMatch, revokedAt: string): Promise<number>;
  /** Distinct questions the user has answered, from the day theirs count from (ResolvedPlan.freeFrom). */
  answeredQuestionCount(userId: string, freeFrom?: string): Promise<number>;
  /** That day for a student who had a school's or a tutor's seat (free-start.ts), or null. Absent on a stand-in source. */
  freeStart?(userId: string): Promise<FreeStart | null>;
  /** The user's `users.sat_test_date` (YYYY-MM-DD), or null when none is set. */
  satTestDate(userId: string): Promise<string | null>;
  /** Every change of that date and each yes to a later one, oldest first (access-date.ts). Absent on a
   *  stand-in source: access follows the date on the account. */
  satDateMoves?(userId: string): Promise<SatDateMove[]>;
  /** The SATs the user's Cohort could end with (cohort-sat.ts, CohortSats): their Cohort classes'
   *  SATs, and the program SAT of the paid seat behind each of these Cohort grants' `source_ref`s.
   *  Each purchase takes its own (cohortSatFor). */
  cohortSats(userId: string, sourceRefs: readonly string[]): Promise<CohortSats>;
  /** The seats behind these Cohort grants' `source_ref`s that open on a day before the first class
   *  (cohort-deposits.ts). Absent on a stand-in source: every seat is open. */
  depositSeats?(userId: string, sourceRefs: readonly string[]): Promise<DepositSeats>;
  /** Whether any of the user's Private hours are not yet held: bought (every current package plus
   *  hours bought on the Schedule) less the sessions held, missed or forfeited. A session booked
   *  and still to come is not held. Absent on a stand-in source: the SAT rule alone. */
  privateHoursLeft?(userId: string): Promise<boolean>;
  /** The plan the user picked with the testing switch (`tester_plans`), or null. */
  testerPlan(userId: string): Promise<TesterPlanId | null>;
  /** Save the user's testing-switch plan. */
  saveTesterPlan(userId: string, planId: TesterPlanId): Promise<void>;
}

/** One active source of access. */
export interface PlanSource {
  /** "subscription" for a Stripe plan, "tester" for the testing switch, otherwise the grant's source. */
  kind: "subscription" | "tester" | GrantSource;
  planId: PlanId;
  /** `stripe_subscription_id`, or `plan_grants.id`. */
  id: string;
  /** When it stops counting: period end, expiry, or a purchase's SAT day end. Null = open-ended. */
  endsAt: string | null;
  /** The tutor paying for a tutor-affiliate grant. */
  sponsorUserId?: string;
  /** A Cohort seat bought: when its Pro opened (cohort-opening.ts), which the study plan counts from. */
  openedAt?: string;
  /** The same seat's first class day (YYYY-MM-DD), when it is known. */
  classStarts?: string;
}

export interface ResolvedPlan extends PlanAccess {
  userId: string;
  /** The most generous active plan: the one to call "your plan". */
  planId: PlanId;
  /** Every active plan, most generous first; ["free"] when there is nothing else. */
  planIds: PlanId[];
  /** The union of every active source's access. */
  entitlements: PlanEntitlements;
  /** The active sources, most generous first. */
  sources: PlanSource[];
  /** A Cohort seat held with the deposit that has not opened yet, and the moment it does (null: its class
   *  has no day yet). It counts as a seat everywhere one is sold or refused, and opens nothing. Absent
   *  once the Cohort is open, and for everyone else. */
  cohortOpens?: { at: string | null; full?: true };
  /** The account has had a subscription, whatever became of it: its free trial is behind it, and Pro is
   *  paid from the first day (start-checkout.ts). Absent for an account that never had one. */
  hadPlan?: true;
  /** Their own Pro plan's last payment failed and it is off until that is paid. */
  proOverdue?: true;
  /** On Free since a plan they paid for ended by itself: the last one, and when. A refunded Cohort, or one
   *  paused, has not. */
  ended?: EndedPlan;
  /** On Free since their school's time ended, or since a school or a tutor took them off: the moment Free's
   *  questions count from (free-start.ts). Absent for everyone else, whose every answer counts. */
  freeFrom?: string;
}

/** Whether the Pro a student is on comes from an outside tutor's code. It counts only while that tutor's own plan
 *  runs (resolve.ts), and a plan of the student's own comes before it. */
export const proFromTutor = (plan: Pick<ResolvedPlan, "planId" | "sources"> | null): boolean =>
  plan?.planId === "practice" && !!plan.sources?.some((s) => s.kind === "tutor-affiliate");

/** The free days on a student's own Pro: once, with their first plan, and none while an outside tutor's code gives them
 *  Pro (founder, 2026-12-31: "No free days"). Off the code, or once the tutor's plan stops, the usual rule is back. */
export const proFreeDays = (
  plan: Pick<ResolvedPlan, "planId" | "sources"> | null,
  hadPlan: boolean
): number => (hadPlan || proFromTutor(plan) ? 0 : PRO_TRIAL.days);

export interface GrantResult {
  grant: PlanGrant;
  /** `existing`: the same grant was already there (a retry). `restored`: it had been revoked. */
  status: "created" | "existing" | "restored";
}

/** A grant the rules refuse: the tutor's subscription is not active, or the roster is full. */
export class PlanGrantError extends Error {}
