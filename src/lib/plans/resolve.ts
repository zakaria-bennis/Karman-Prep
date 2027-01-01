// ============================================================
// Server only: load a user's plan sources (Stripe subscriptions and
// plan grants), resolve the most generous active access, count
// free-plan usage, and create or revoke grants. All database access
// sits behind PlanDataSource, so tests pass a fake.
// ============================================================

import { z } from "zod";
import { SCHOOL_PLAN, TUTOR_AFFILIATE_PLAN } from "@/lib/marketing/offer";
import type { EndedPlan } from "@/lib/portal/plan-word";
import { affiliateAccess, affiliateRanAt } from "@/lib/tutor-affiliate/rules";
import type { PlanUsage } from "./access";
import {
  GRANT_PLAN_IDS,
  ONE_TIME_PLAN_IDS,
  SUBSCRIPTION_PLAN_IDS,
  compareGenerosity,
  mergeEntitlements,
  type SubscriptionPlanId,
} from "./catalog";
import { accessDateOf, type SatDateMove } from "./access-date";
import { openedAt, openingOf, type DepositSeats, type SeatWaits } from "./cohort-opening";
import { cohortSatFor, NO_COHORT_SATS, type CohortSats } from "./cohort-sat";
import { isPurchaseAccessOpen, purchaseAccessEndsAt } from "./purchase-access";
import {
  testerPlanInputSchema,
  testerResolvedPlan,
  testerSwitchOn,
  type TesterPlanId,
  type TesterPlanInput,
} from "./tester";

import { GRANT_SOURCES, PlanGrantError } from "./plan-data";
import type {
  PlanDataSource,
  PlanGrant,
  PlanSource,
  ResolvedPlan,
  SubscriptionRecord,
  GrantResult,
  GrantTerms,
} from "./plan-data";
import { supabasePlanDataSource } from "./supabase-source";

export * from "./plan-data";
export { COUNTED_RUN_KINDS, countedQuestionIds, supabasePlanDataSource } from "./supabase-source";

// ---------- Rules (pure) ----------

const PRO = "pro";

const isSubscriptionPlanId = (value: string | null): value is SubscriptionPlanId =>
  (SUBSCRIPTION_PLAN_IDS as readonly (string | null)[]).includes(value);

/** active and trialing count. A renewal that failed (past_due) ends Pro at once (founder, 2026-12-28) and
 *  comes back when it is paid; an outside tutor's own plan has a few days more (tutor-affiliate/rules.ts). */
export function isSubscriptionActive(sub: SubscriptionRecord, now: Date): boolean {
  if (sub.planId === "tutor-affiliate") return affiliateAccess(sub, now) === "active";
  return sub.status === "active" || sub.status === "trialing";
}

/** Started, not expired, not revoked. (Affiliate grants also need an active sponsor.) */
export function isGrantCurrent(grant: PlanGrant, now: Date): boolean {
  const t = now.getTime();
  return (
    grant.revokedAt === null &&
    Date.parse(grant.startsAt) <= t &&
    (grant.expiresAt === null || Date.parse(grant.expiresAt) > t)
  );
}

const hasActiveAffiliate = (subs: readonly SubscriptionRecord[], tutorId: string, now: Date) =>
  subs.some(
    (s) => s.userId === tutorId && s.planId === "tutor-affiliate" && isSubscriptionActive(s, now)
  );

const earlier = (a: string | null, b: string | null) =>
  a === null ? b : b === null || Date.parse(a) <= Date.parse(b) ? a : b;

/**
 * Turn loaded rows into a user's access. `subscriptions` holds the user's own
 * rows plus their affiliate sponsors' rows; the rest are ignored. A purchase
 * grant also counts only until its SAT day is over (purchase-access.ts): for a
 * Cohort, its own cohort's SAT when one is known that had not come when it was
 * bought (cohort-sat.ts, cohortSatFor), otherwise the date its access follows from the ones
 * the user saved: the first, one later date, and any later one agreed to (access-date.ts).
 *
 * Except Private hours: they never end with an SAT while any of them are not yet
 * held (founder, 2026-12-17: "we should never just take out users' hours just
 * because their SAT day ended ... they're going to get what they paid for").
 * `privateHoursLeft` says so. A revoked or refunded-and-revoked package still
 * ends (isGrantCurrent), and so does one whose own expiry has come.
 */
export function resolvePlan(input: {
  userId: string;
  subscriptions: readonly SubscriptionRecord[];
  grants: readonly PlanGrant[];
  /** The user's `sat_test_date` (YYYY-MM-DD); null when none is set. */
  satTestDate: string | null;
  /** Every change of that date (access-date.ts); absent when nothing is recorded. */
  satDateMoves?: readonly SatDateMove[];
  /** The SATs the user's Cohort could end with (cohort-sat.ts, CohortSats); absent when none is
   *  known. Each Cohort purchase takes its own (cohortSatFor). */
  cohortSats?: CohortSats;
  /** True when some of the student's Private hours are not yet held (unbooked, or booked for a
   *  session still to come): their packages then outlast the SAT. Absent or false: the SAT rule. */
  privateHoursLeft?: boolean;
  /** The Cohort seats that open on a day before the first class (cohort-opening.ts); absent when
   *  there are none. */
  depositSeats?: DepositSeats;
  now?: Date;
}): ResolvedPlan {
  const { userId, subscriptions, grants, satTestDate } = input;
  const cohortSats = input.cohortSats ?? NO_COHORT_SATS;
  const now = input.now ?? new Date();
  const sources: PlanSource[] = [];
  const waiting: SeatWaits[] = [];
  const over: EndedPlan[] = [];
  for (const sub of subscriptions) {
    if (sub.userId === userId && sub.planId === PRO && sub.status === "canceled" && sub.canceledAt)
      over.push({ planId: PRO, at: sub.canceledAt });
    if (sub.userId !== userId || !isSubscriptionActive(sub, now)) continue;
    if (!isSubscriptionPlanId(sub.planId)) {
      console.warn(
        `[plans] active subscription ${sub.stripeSubscriptionId} has unknown plan_id ${sub.planId}; ignored`
      );
      continue;
    }
    const endsAt = sub.currentPeriodEnd;
    sources.push({
      kind: "subscription",
      planId: sub.planId,
      id: sub.stripeSubscriptionId,
      endsAt,
    });
  }
  for (const grant of grants) {
    if (grant.userId !== userId) continue;
    if (!isGrantCurrent(grant, now)) {
      const own = grant.source === "purchase" && grant.planId === "cohort" && !grant.revokedAt;
      if (own && grant.expiresAt && Date.parse(grant.expiresAt) <= now.getTime())
        over.push({ planId: "cohort", at: grant.expiresAt });
      // a school's class or a tutor's code they were taken off, or left
      const seat =
        grant.source === "school" ? "school" : grant.source === "tutor-affiliate" ? "tutor" : null;
      const at = grant.revokedAt ?? grant.expiresAt;
      if (seat && at && Date.parse(at) <= now.getTime()) {
        // the seat was taken back while the school's license may still run: the student hears that, not that it ended
        const left = seat === "school" && at === grant.revokedAt;
        over.push({ planId: seat, at, ...(left ? { left } : {}) });
      }
      continue;
    }
    const sponsor = grant.sponsorUserId;
    if (
      grant.source === "tutor-affiliate" &&
      !(sponsor && hasActiveAffiliate(subscriptions, sponsor, now))
    )
      continue;
    const purchase = grant.source === "purchase";
    // the Cohort ends with its own SAT, whatever date the student saves (founder, 2026-12-09): its own
    // seat's, and a class's still on sale when it was bought (an earlier cohort never dates it)
    const satDay =
      (grant.planId === "cohort" ? cohortSatFor(cohortSats, grant) : null) ??
      accessDateOf({
        saved: satTestDate,
        moves: input.satDateMoves ?? [],
        since: grant.startsAt,
      }).day;
    const satOver = purchase && !isPurchaseAccessOpen(satDay, now);
    const forHours = satOver && isPrivatePlan(grant.planId) && input.privateHoursLeft === true;
    if (satOver && !forHours) {
      const at = grant.planId === "cohort" ? purchaseAccessEndsAt(satDay) : null;
      if (at) over.push({ planId: "cohort", at });
      continue;
    }
    // a Cohort seat opens two weeks before its first class, or a month when paid in full
    const seat = grant.sourceRef ? input.depositSeats?.[grant.sourceRef] : undefined;
    const cohort = purchase && grant.planId === "cohort";
    if (cohort) {
      const opening = openingOf(seat, now);
      if (!opening.open) {
        waiting.push({ at: opening.at, ...(opening.full ? { full: true as const } : {}) });
        continue;
      }
    }
    sources.push({
      kind: grant.source,
      planId: grant.planId,
      id: grant.id,
      endsAt:
        purchase && !forHours
          ? earlier(grant.expiresAt, purchaseAccessEndsAt(satDay))
          : grant.expiresAt,
      ...(sponsor ? { sponsorUserId: sponsor } : {}),
      ...(cohort ? { openedAt: openedAt(seat, grant.startsAt, now) } : {}),
      ...(cohort && seat?.startDay ? { classStarts: seat.startDay } : {}),
    });
  }
  sources.sort((a, b) => compareGenerosity(a.planId, b.planId));
  const planIds = [...new Set(sources.map((source) => source.planId))];
  return {
    userId,
    planId: planIds[0] ?? "free",
    planIds: planIds.length ? planIds : ["free"],
    entitlements: mergeEntitlements(planIds),
    sources,
    // the nearest day known; none once a Cohort is open
    ...(waiting.length && !planIds.includes("cohort")
      ? {
          cohortOpens: [...waiting].sort((a, b) =>
            (a.at ?? "9999").localeCompare(b.at ?? "9999")
          )[0],
        }
      : {}),
    ...(subscriptions.some((s) => s.userId === userId) ? { hadPlan: true as const } : {}),
    ...(planIds.every((id) => id === "practice") &&
    subscriptions.some((s) => s.userId === userId && s.planId === PRO && s.status === "past_due")
      ? { proOverdue: true as const }
      : {}),
    ...(!planIds.length && over.length
      ? { ended: over.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] }
      : {}),
  };
}

// ---------- Input validation ----------

const clerkIdSchema = z.string().trim().min(1).max(200);
const refSchema = z.string().trim().min(1).max(500);
const instantSchema = z
  .union([z.date(), z.string().datetime({ offset: true })])
  .transform((value) => new Date(value))
  .refine((date) => !Number.isNaN(date.getTime()), "Invalid date");

export const grantPlanInputSchema = z
  .object({
    userId: clerkIdSchema,
    planId: z.enum(GRANT_PLAN_IDS),
    source: z.enum(GRANT_SOURCES),
    /** Checkout session id, school license id, affiliate redemption id, or an admin note id. */
    sourceRef: refSchema,
    /** Required for tutor-affiliate grants, refused for the others. */
    sponsorUserId: clerkIdSchema.optional(),
    startsAt: instantSchema.optional(),
    expiresAt: instantSchema.optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if (
      input.source === "purchase" &&
      !(ONE_TIME_PLAN_IDS as readonly string[]).includes(input.planId)
    )
      issue("planId", `A purchase grant is for a one-time plan: ${ONE_TIME_PLAN_IDS.join(", ")}.`);
    if (input.source === "school" && input.planId !== SCHOOL_PLAN.studentPlan)
      issue("planId", `A school seat is the ${SCHOOL_PLAN.studentPlan} plan.`);
    if (input.source === "tutor-affiliate") {
      if (input.planId !== TUTOR_AFFILIATE_PLAN.studentPlan)
        issue("planId", `A tutor-affiliate seat is the ${TUTOR_AFFILIATE_PLAN.studentPlan} plan.`);
      if (!input.sponsorUserId) issue("sponsorUserId", "A tutor-affiliate grant names its tutor.");
      else if (input.sponsorUserId === input.userId)
        issue("sponsorUserId", "A tutor cannot sponsor their own account.");
    } else if (input.sponsorUserId !== undefined) {
      issue("sponsorUserId", "Only tutor-affiliate grants have a sponsor.");
    }
    if (input.startsAt && input.expiresAt && input.expiresAt <= input.startsAt)
      issue("expiresAt", "A grant must expire after it starts.");
  });
export type GrantPlanInput = z.input<typeof grantPlanInputSchema>;

export const purchaseGrantInputSchema = z
  .object({
    userId: clerkIdSchema,
    planId: z.enum(ONE_TIME_PLAN_IDS),
    checkoutSessionId: refSchema,
    /** When the payment happened (Stripe's `created`); defaults to now. */
    purchasedAt: instantSchema.optional(),
  })
  .strict();
export type PurchaseGrantInput = z.input<typeof purchaseGrantInputSchema>;

export const revokeGrantInputSchema = z.union([
  z.object({ grantId: z.string().uuid() }).strict(),
  z.object({ source: z.enum(GRANT_SOURCES), sourceRef: refSchema, userId: clerkIdSchema }).strict(),
]);
export type RevokeGrantInput = z.input<typeof revokeGrantInputSchema>;

// ---------- Public API ----------

/** A tester's saved plan while the site lock is on; null otherwise, or when it cannot be read (the
 *  student then keeps the plan they hold, rather than dropping to Free). */
async function testerChoice(
  id: string,
  source: PlanDataSource,
  env: Readonly<Record<string, string | undefined>>
): Promise<TesterPlanId | null> {
  if (!testerSwitchOn(env)) return null;
  return source.testerPlan(id).catch((error: unknown) => {
    console.error(
      "[plans] tester plan read failed:",
      error instanceof Error ? error.message : error
    );
    return null;
  });
}

/**
 * The user's access: the most generous of every active subscription and grant. While the site lock
 * is on, a plan picked with the testing switch replaces all of them (tester.ts).
 */
export async function getPlan(
  userId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date(),
  env: Readonly<Record<string, string | undefined>> = process.env
): Promise<ResolvedPlan> {
  const id = clerkIdSchema.parse(userId);
  const [tester, own, grants] = await Promise.all([
    testerChoice(id, source, env),
    source.subscriptions([id]),
    // the revoked ones too: a school's seat that was given up still tells (freeFrom below)
    (source.everyGrant ?? source.grants)(id),
  ]);
  if (tester) return testerResolvedPlan(id, tester);
  const current = grants.filter((grant) => isGrantCurrent(grant, now));
  const sponsorIds = new Set<string>();
  for (const grant of current) {
    if (grant.source === "tutor-affiliate" && grant.sponsorUserId)
      sponsorIds.add(grant.sponsorUserId);
  }
  // The SAT date only matters to a purchase, so skip the lookup without one; the Cohort's own SAT only
  // to a Cohort purchase.
  const cohortRefs = current
    .filter((grant) => grant.source === "purchase" && grant.planId === "cohort")
    .map((grant) => grant.sourceRef)
    .filter((ref): ref is string => !!ref);
  const purchases = current.filter((grant) => grant.source === "purchase");
  const [sponsors, satTestDate, satDateMoves, cohortSats, depositSeats] = await Promise.all([
    sponsorIds.size ? source.subscriptions([...sponsorIds]) : [],
    purchases.length ? source.satTestDate(id) : null,
    purchases.length ? source.satDateMoves?.(id) : undefined,
    cohortRefs.length ? source.cohortSats(id, cohortRefs) : NO_COHORT_SATS,
    cohortRefs.length ? source.depositSeats?.(id, cohortRefs) : undefined,
  ]);
  // asked only once a Private package's SAT is over: whether its hours outlast it
  const privateHoursLeft = purchases.some(
    (g) =>
      isPrivatePlan(g.planId) &&
      !isPurchaseAccessOpen(
        accessDateOf({ saved: satTestDate, moves: satDateMoves ?? [], since: g.startsAt }).day,
        now
      )
  )
    ? await hoursLeftOf(id, source)
    : undefined;
  const plan = resolvePlan({
    userId: id,
    subscriptions: [...own, ...sponsors],
    grants,
    satTestDate,
    satDateMoves,
    cohortSats,
    privateHoursLeft,
    depositSeats,
    now,
  });
  // asked only for a student on Free who lost Pro from a school or a tutor, so nobody else waits for it
  const start =
    plan.entitlements.questionLimit !== null &&
    source.freeStart &&
    (await hadGivenPro(grants, source))
      ? await source.freeStart(id)
      : null;
  if (!start) return plan;
  return {
    ...plan,
    freeFrom: start.from,
    ...(start.ended
      ? { entitlements: { ...plan.entitlements, questionLimit: SCHOOL_PLAN.newQuestions } }
      : {}),
  };
}

/** A school's seat, or a place on a tutor's list that ended while the tutor's plan still ran. A student already on
 *  Free when their tutor's plan stopped loses nothing by being taken off. */
async function hadGivenPro(grants: readonly PlanGrant[], source: PlanDataSource): Promise<boolean> {
  if (grants.some((g) => g.source === "school")) return true;
  const ended = grants.filter(
    (g) => g.source === "tutor-affiliate" && g.sponsorUserId && g.revokedAt
  );
  if (!ended.length) return false;
  const held = await source.subscriptions([...new Set(ended.map((g) => g.sponsorUserId!))]);
  const paid = await Promise.all(
    held
      .filter((s) => s.planId === "tutor-affiliate")
      .map(async (s) => ({ ...s, stoppedAt: await stoppedAtOr(s, source) }))
  );
  return ended.some((g) =>
    paid.some((s) => s.userId === g.sponsorUserId && affiliateRanAt(s, g.revokedAt!))
  );
}

/** When a tutor plan that is off now stopped. A failed read is as if nothing said: no fresh start for it, and the
 *  student's page still opens. */
async function stoppedAtOr(s: SubscriptionRecord, source: PlanDataSource): Promise<string | null> {
  try {
    return (await source.tutorPlanStoppedAt?.(s)) ?? null;
  } catch (e) {
    console.error("[plans] when a tutor's plan stopped could not be read:", e);
    return null;
  }
}

const isPrivatePlan = (planId: string) => planId === "private-10" || planId === "private-20";

/** Whether the student's Private hours are not all held. A failed read keeps the package open: what
 *  was paid for is never taken away on a moment's fault. */
async function hoursLeftOf(id: string, source: PlanDataSource): Promise<boolean | undefined> {
  if (!source.privateHoursLeft) return undefined;
  try {
    return await source.privateHoursLeft(id);
  } catch (e) {
    console.error("[plans] Private hours could not be read; the package stays open:", e);
    return true;
  }
}

/** The testing switch is off: the site lock is off, so every plan is the one actually held. */
export class TesterSwitchOffError extends Error {}

/**
 * The testing switch: save the plan a tester picked and return their access with it. Refused unless
 * the site lock is on, and only for the five plans in TESTER_PLAN_IDS. Never touches Stripe.
 */
export async function setTesterPlan(
  userId: string,
  input: TesterPlanInput,
  source: PlanDataSource = supabasePlanDataSource(),
  env: Readonly<Record<string, string | undefined>> = process.env
): Promise<ResolvedPlan> {
  if (!testerSwitchOn(env)) throw new TesterSwitchOffError("The testing switch is off.");
  const id = clerkIdSchema.parse(userId);
  const { planId } = testerPlanInputSchema.parse(input);
  await source.saveTesterPlan(id, planId);
  return testerResolvedPlan(id, planId);
}

/** Free-plan usage. Only needed when the plan has a `questionLimit`. `freeFrom` is the plan's own
 *  (ResolvedPlan): the moment its questions count from. */
export async function getUsage(
  userId: string,
  freeFrom: string | undefined,
  source: PlanDataSource = supabasePlanDataSource()
): Promise<PlanUsage> {
  const id = clerkIdSchema.parse(userId);
  return { questionsAnswered: await source.answeredQuestionCount(id, freeFrom) };
}

async function roster(tutorUserId: string, source: PlanDataSource, now: Date) {
  const tutor = clerkIdSchema.parse(tutorUserId);
  const [subs, grants] = await Promise.all([
    source.subscriptions([tutor]),
    source.sponsoredGrants(tutor),
  ]);
  const students = new Set(
    grants
      .filter(
        (g) => g.source === "tutor-affiliate" && g.sponsorUserId === tutor && isGrantCurrent(g, now)
      )
      .map((g) => g.userId)
  );
  return { active: hasActiveAffiliate(subs, tutor, now), students };
}

/**
 * Give a user a plan. Idempotent on (source, sourceRef, userId): a retry returns
 * the stored grant. Granting a revoked school, tutor-affiliate or admin grant
 * again restores it; a revoked purchase (a refund) stays revoked.
 * Tutor-affiliate grants need the tutor's active subscription and a free seat.
 */
export async function grantPlan(
  input: GrantPlanInput,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<GrantResult> {
  const g = grantPlanInputSchema.parse(input);
  if (g.source === "tutor-affiliate" && g.sponsorUserId) {
    const { active, students } = await roster(g.sponsorUserId, source, now);
    if (!active) throw new PlanGrantError("The tutor's affiliate subscription is not active.");
    if (!students.has(g.userId) && students.size >= TUTOR_AFFILIATE_PLAN.maxStudents)
      throw new PlanGrantError(
        `The tutor already sponsors ${TUTOR_AFFILIATE_PLAN.maxStudents} students.`
      );
  }
  const terms: GrantTerms = {
    planId: g.planId,
    sponsorUserId: g.sponsorUserId ?? null,
    startsAt: (g.startsAt ?? now).toISOString(),
    expiresAt: g.expiresAt?.toISOString() ?? null,
  };
  const stored = await source.insertGrant({
    ...terms,
    userId: g.userId,
    source: g.source,
    sourceRef: g.sourceRef,
  });
  if (stored.created) return { grant: stored.grant, status: "created" };
  if (stored.grant.revokedAt === null || stored.grant.source === "purchase")
    return { grant: stored.grant, status: "existing" };
  return { grant: await source.restoreGrant(stored.grant.id, terms), status: "restored" };
}

/**
 * The Stripe webhook's call after a one-time payment (cohort, private-10,
 * private-20). Idempotent on the checkout session id. `getPlan` keeps it open
 * until its SAT day is over: the Cohort's own SAT, or for Private hours the date
 * their access follows (access-date.ts).
 *
 * A Private package never ends with an SAT while any of its hours are not yet
 * held (resolvePlan).
 */
export async function recordPurchaseGrant(
  input: PurchaseGrantInput,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<GrantResult> {
  const p = purchaseGrantInputSchema.parse(input);
  return grantPlan(
    {
      userId: p.userId,
      planId: p.planId,
      source: "purchase",
      sourceRef: p.checkoutSessionId,
      startsAt: p.purchasedAt ?? now,
    },
    source,
    now
  );
}

/** Withdraw a grant by id, or by (source, sourceRef, userId). Returns how many were revoked. */
export async function revokeGrant(
  input: RevokeGrantInput,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<number> {
  return source.revokeGrants(revokeGrantInputSchema.parse(input), now.toISOString());
}

/** Clerk ids of the students who currently hold a seat on this tutor's code. */
export async function sponsoredStudentIds(
  tutorUserId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<string[]> {
  return [...(await roster(tutorUserId, source, now)).students];
}

/** Seats in use on this tutor's code (distinct students with a current grant). */
export async function activeSponsoredCount(
  tutorUserId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<number> {
  return (await roster(tutorUserId, source, now)).students.size;
}

/** True when the tutor's subscription is active and a seat is free (cap: 50). */
export async function canSponsorMore(
  tutorUserId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<boolean> {
  const { active, students } = await roster(tutorUserId, source, now);
  return active && students.size < TUTOR_AFFILIATE_PLAN.maxStudents;
}

/** Tutor-admin rights over one student: an active subscription and the student on the roster. */
export async function canManageStudent(
  tutorUserId: string,
  studentUserId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<boolean> {
  const student = clerkIdSchema.parse(studentUserId);
  const { active, students } = await roster(tutorUserId, source, now);
  return active && students.has(student);
}
