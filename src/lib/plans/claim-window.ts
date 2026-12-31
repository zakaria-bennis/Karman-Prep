// ============================================================
// The guarantee claim after access ends (independent review of PR 525, 2026-12-09). A Cohort or
// Private purchase stops opening its plan once its SAT day is over (resolve.ts), but the guarantee is
// claimed AFTER that SAT: the score report goes in within GUARANTEE.claimDays days of the test
// (offer.ts). So what the claim needs, the student's score-report upload (score-reports/store.ts,
// ownerFor), rests on a taught purchase whose claim window is still open, not on the live plan. The
// parent's Guarantee page does not: it is the live enrolled status and ends with the plan
// (parent/view-server.ts). The guarantee's own rules are not touched here.
// ============================================================
import type { PlanDataSource, PlanGrant } from "./plan-data";
import { cohortSatFor, NO_COHORT_SATS, type CohortSats } from "./cohort-sat";
import { isClaimOpen } from "./purchase-access";
import { isGrantCurrent } from "./resolve";
import { supabasePlanDataSource } from "./supabase-source";

/** The plans that carry the guarantee. */
export const CLAIM_PLANS = ["cohort", "private-20", "private-10"] as const;
export type ClaimPlan = (typeof CLAIM_PLANS)[number];
const isClaimPlan = (id: string): id is ClaimPlan =>
  (CLAIM_PLANS as readonly string[]).includes(id);

/**
 * The taught plan whose guarantee claim is still open, or null: a current (not revoked) Cohort or
 * Private purchase, its SAT day (the Cohort's own SAT, else the date on the account, which is the test the
 * student takes, whichever date their access follows: access-date.ts), and
 * the claim window after that day not yet over. The Cohort first when there are several.
 */
export function claimPlanOf(input: ClaimInput): ClaimPlan | null {
  return claimPurchaseOf(input)?.plan ?? null;
}

/** A taught purchase whose claim is still open, and the SAT day its claim follows: the Cohort's own, or the
 *  date on the account for Private. Null when no day is known. */
export interface ClaimPurchase {
  /** The purchase's own id (plan_grants.id). */
  id: string;
  plan: ClaimPlan;
  satDay: string | null;
  boughtAt: string;
}

interface ClaimInput {
  userId: string;
  grants: readonly PlanGrant[];
  satTestDate: string | null;
  /** The SATs the student's Cohort could end with (cohort-sat.ts, CohortSats); each Cohort purchase
   *  takes its own (cohortSatFor), as the plan does. */
  cohortSats?: CohortSats;
  now: Date;
}

/** The SAT one Cohort purchase is claimed on: its own seat's, or a later class they moved to. Never the SAT of
 *  another Cohort they bought: access may run to the later of the two (cohort-sat.ts), a claim may not. */
function claimSatOf(g: PlanGrant, cohorts: readonly PlanGrant[], sats: CohortSats): string | null {
  const ownOf = (x: PlanGrant) => (x.sourceRef ? sats.seatDays[x.sourceRef] : undefined);
  const own = ownOf(g);
  const others = cohorts.filter((x) => x.id !== g.id);
  const theirs = new Set(others.map(ownOf));
  // a Cohort bought since whose seat names no program: the class they are in now is most likely that one's
  const newer = others.some((x) => !ownOf(x) && Date.parse(x.startsAt) > Date.parse(g.startsAt));
  const classDays = own && newer ? [] : sats.classDays.filter((d) => d === own || !theirs.has(d));
  return cohortSatFor({ classDays, seatDays: g.sourceRef && own ? { [g.sourceRef]: own } : {} }, g);
}

/** Every purchase whose claim is still open, the one to claim first in front: the Cohort's before Private's, then the
 *  first SAT (the guarantee is for a student's first program, offer.ts), so buying the next Cohort never closes
 *  the claim on this one. */
export function claimPurchasesOf(input: ClaimInput): ClaimPurchase[] {
  const mine = input.grants.filter(
    (g) =>
      g.userId === input.userId &&
      g.source === "purchase" &&
      isClaimPlan(g.planId) &&
      g.revokedAt === null
  );
  const cohorts = mine.filter((g) => g.planId === "cohort");
  return mine
    .flatMap((g): ClaimPurchase[] => {
      if (!isClaimPlan(g.planId) || !isGrantCurrent(g, input.now)) return [];
      const satDay =
        (g.planId === "cohort"
          ? claimSatOf(g, cohorts, input.cohortSats ?? NO_COHORT_SATS)
          : null) ?? input.satTestDate;
      return isClaimOpen(satDay, input.now)
        ? [{ id: g.id, plan: g.planId, satDay: satDay?.slice(0, 10) ?? null, boughtAt: g.startsAt }]
        : [];
    })
    .sort(
      (a, b) =>
        CLAIM_PLANS.indexOf(a.plan) - CLAIM_PLANS.indexOf(b.plan) ||
        (a.satDay ?? "9999").localeCompare(b.satDay ?? "9999") ||
        Date.parse(a.boughtAt) - Date.parse(b.boughtAt)
    );
}

/** The purchase to claim first. */
export const claimPurchaseOf = (input: ClaimInput): ClaimPurchase | null =>
  claimPurchasesOf(input)[0] ?? null;

/**
 * True when the student holds (or held) a Cohort purchase: a Cohort purchase grant that was never
 * refunded, whatever its SAT. This is what keeps the Settings Scholarship folder in view after the
 * Cohort plan has ended (VISIBILITY ONLY: which cohorts qualify, who qualifies, and every check made
 * when a claim is sent are unchanged; scholarship/service.ts). It has no closing day yet, so it errs
 * toward the payer: the scholarship is claimed COHORT_SCHOLARSHIP.claimDays after scores come out, and
 * how long after a test that is waits for one number from the founder (FOR-FOUNDER.md).
 */
export function heldCohortPurchase(
  userId: string,
  grants: readonly PlanGrant[],
  now: Date
): boolean {
  return grants.some(
    (g) =>
      g.userId === userId &&
      g.source === "purchase" &&
      g.planId === "cohort" &&
      g.revokedAt === null &&
      Date.parse(g.startsAt) <= now.getTime()
  );
}

/** claimPlanOf and heldCohortPurchase, read from the database in one go. */
export async function getClaimState(
  userId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<{
  plan: ClaimPlan | null;
  heldCohort: boolean;
  /** They bought a taught plan once, refunded since or not. */
  bought: boolean;
}> {
  const grants = (await source.grants(userId)).filter(
    (g) => g.source === "purchase" && isClaimPlan(g.planId)
  );
  if (!grants.length) return { plan: null, heldCohort: false, bought: false };
  return {
    plan: (await claimPurchasesFrom(userId, grants, source, now))[0]?.plan ?? null,
    heldCohort: heldCohortPurchase(userId, grants, now),
    bought: true,
  };
}

/** claimPlanOf, read from the database. */
export async function getClaimPlan(
  userId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<ClaimPlan | null> {
  return (await getClaimPurchases(userId, source, now))[0]?.plan ?? null;
}

/** claimPurchasesOf, read from the database. */
export async function getClaimPurchases(
  userId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<ClaimPurchase[]> {
  const grants = (await source.grants(userId)).filter(
    (g) => g.source === "purchase" && isClaimPlan(g.planId)
  );
  return grants.length ? claimPurchasesFrom(userId, grants, source, now) : [];
}

async function claimPurchasesFrom(
  userId: string,
  grants: readonly PlanGrant[],
  source: PlanDataSource,
  now: Date
): Promise<ClaimPurchase[]> {
  // every Cohort not refunded, one bought after `now` too: its SAT is its own, and never dates an earlier one
  const cohortRefs = grants
    .filter((g) => g.planId === "cohort" && g.revokedAt === null)
    .map((g) => g.sourceRef)
    .filter((ref): ref is string => !!ref);
  const [satTestDate, cohortSats] = await Promise.all([
    source.satTestDate(userId),
    cohortRefs.length ? source.cohortSats(userId, cohortRefs) : NO_COHORT_SATS,
  ]);
  return claimPurchasesOf({ userId, grants, satTestDate, cohortSats, now });
}
