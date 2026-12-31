// ============================================================
// The guarantee claim after access ends (independent review of PR 525, 2026-12-09). A Cohort or
// Private purchase stops opening its plan once its SAT day is over (resolve.ts), but the guarantee is
// claimed AFTER that SAT: the score report goes in within GUARANTEE.claimDays days of the test
// (offer.ts). So what the claim needs, the student's score-report upload (score-reports/store.ts,
// ownerFor), rests on a taught purchase whose claim window is still open, not on the live plan. The
// parent's Guarantee page does not: it is the live enrolled status and ends with the plan
// (parent/view-server.ts). The guarantee's own rules are not touched here.
// ============================================================
import { GUARANTEE } from "@/lib/marketing/offer";
import type { PlanDataSource, PlanGrant } from "./plan-data";
import { cohortSatFor, NO_COHORT_SATS, type CohortSats } from "./cohort-sat";
import { purchaseAccessEndsAt, SAT_DATE_PATTERN } from "./purchase-access";
import { isGrantCurrent } from "./resolve";
import { supabasePlanDataSource } from "./supabase-source";

/** The plans that carry the guarantee. */
export const CLAIM_PLANS = ["cohort", "private-20", "private-10"] as const;
export type ClaimPlan = (typeof CLAIM_PLANS)[number];
const isClaimPlan = (id: string): id is ClaimPlan =>
  (CLAIM_PLANS as readonly string[]).includes(id);

const DAY = 86_400_000;

/** The YYYY-MM-DD day `days` after `day`. */
function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** True while a claim on a purchase whose SAT day is `satDay` may still be made: through day
 *  GUARANTEE.claimDays after the SAT, in every time zone (the same end-of-day rule as access,
 *  purchase-access.ts). With no SAT day the purchase is still open, so its claim is too. */
export function isClaimOpen(satDay: string | null, now: Date): boolean {
  if (!satDay) return true;
  const day = satDay.slice(0, 10);
  if (!SAT_DATE_PATTERN.test(day)) return false;
  const ends = purchaseAccessEndsAt(addDays(day, GUARANTEE.claimDays));
  return ends !== null && now.getTime() < Date.parse(ends);
}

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
  plan: ClaimPlan;
  satDay: string | null;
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

/** The same purchase, with its SAT day. */
export function claimPurchaseOf(input: ClaimInput): ClaimPurchase | null {
  const open = input.grants.flatMap((g): ClaimPurchase[] => {
    if (
      g.userId !== input.userId ||
      g.source !== "purchase" ||
      !isClaimPlan(g.planId) ||
      !isGrantCurrent(g, input.now)
    )
      return [];
    const satDay =
      (g.planId === "cohort" ? cohortSatFor(input.cohortSats ?? NO_COHORT_SATS, g) : null) ??
      input.satTestDate;
    return isClaimOpen(satDay, input.now)
      ? [{ plan: g.planId, satDay: satDay?.slice(0, 10) ?? null }]
      : [];
  });
  for (const plan of CLAIM_PLANS) {
    // the later SAT of two purchases of one plan, as access does (errs toward the payer)
    const best = open
      .filter((o) => o.plan === plan)
      .sort((a, b) => (b.satDay ?? "9999").localeCompare(a.satDay ?? "9999"))[0];
    if (best) return best;
  }
  return null;
}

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
): Promise<{ plan: ClaimPlan | null; heldCohort: boolean }> {
  const grants = (await source.grants(userId)).filter(
    (g) => g.source === "purchase" && isClaimPlan(g.planId)
  );
  if (!grants.length) return { plan: null, heldCohort: false };
  return {
    plan: (await claimPurchaseFrom(userId, grants, source, now))?.plan ?? null,
    heldCohort: heldCohortPurchase(userId, grants, now),
  };
}

/** claimPlanOf, read from the database. */
export async function getClaimPlan(
  userId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<ClaimPlan | null> {
  return (await getClaimPurchase(userId, source, now))?.plan ?? null;
}

/** claimPurchaseOf, read from the database. */
export async function getClaimPurchase(
  userId: string,
  source: PlanDataSource = supabasePlanDataSource(),
  now: Date = new Date()
): Promise<ClaimPurchase | null> {
  const grants = (await source.grants(userId)).filter(
    (g) => g.source === "purchase" && isClaimPlan(g.planId)
  );
  if (!grants.length) return null;
  return claimPurchaseFrom(userId, grants, source, now);
}

async function claimPurchaseFrom(
  userId: string,
  grants: readonly PlanGrant[],
  source: PlanDataSource,
  now: Date
): Promise<ClaimPurchase | null> {
  // the Cohort SAT is looked up from the current purchases only, as the plan itself does (resolve.ts)
  const cohortRefs = grants
    .filter((g) => g.planId === "cohort" && isGrantCurrent(g, now))
    .map((g) => g.sourceRef)
    .filter((ref): ref is string => !!ref);
  const [satTestDate, cohortSats] = await Promise.all([
    source.satTestDate(userId),
    cohortRefs.length ? source.cohortSats(userId, cohortRefs) : NO_COHORT_SATS,
  ]);
  return claimPurchaseOf({ userId, grants, satTestDate, cohortSats, now });
}
