// The stand-ins resolve.test.ts and resolve-hours.test.ts share: a clock, users, rows and an
// in-memory PlanDataSource.
import {
  getPlan,
  type GrantSource,
  type PlanDataSource,
  type PlanGrant,
  type SubscriptionRecord,
} from "./resolve";
import type { GrantPlanId } from "./catalog";
import type { SatDateMove } from "./access-date";
import type { TesterPlanId } from "./tester";

export const NOW = new Date("2026-11-08T12:00:00.000Z");
export const DAY = 86_400_000;
export const at = (days: number) => new Date(NOW.getTime() + days * DAY).toISOString();
export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const STUDENT = "user_student";
export const TUTOR = "user_tutor";

export function sub(
  userId: string,
  planId: string | null,
  status = "active",
  periodEndDays = 30
): SubscriptionRecord {
  return {
    userId,
    planId,
    status,
    currentPeriodEnd: at(periodEndDays),
    stripeSubscriptionId: `sub_${userId}_${planId}_${status}`,
  };
}

let grantCount = 1000;
export function grant(
  userId: string,
  planId: GrantPlanId,
  source: GrantSource,
  extra: Partial<PlanGrant> = {}
): PlanGrant {
  return {
    id: uuid(++grantCount),
    userId,
    planId,
    source,
    sourceRef: `ref_${grantCount}`,
    sponsorUserId: source === "tutor-affiliate" ? TUTOR : null,
    startsAt: at(-1),
    expiresAt: null,
    revokedAt: null,
    createdAt: at(-1),
    ...extra,
  };
}

export function fakeSource(
  init: {
    subscriptions?: SubscriptionRecord[];
    grants?: PlanGrant[];
    answered?: number;
    satTestDate?: string | null;
    moves?: SatDateMove[];
    testerPlan?: TesterPlanId | null;
    /** Whether the student's Private hours are not all held; "fail" when that read fails. */
    hoursLeft?: boolean | "fail";
  } = {}
) {
  const subscriptions = [...(init.subscriptions ?? [])];
  const grants = [...(init.grants ?? [])];
  /** The student's `users` row; set `satTestDate` to mimic a later edit. */
  const user: { satTestDate: string | null; testerPlan: TesterPlanId | null } = {
    satTestDate: init.satTestDate ?? null,
    testerPlan: init.testerPlan ?? null,
  };
  let n = 0;
  const matches = (g: PlanGrant, match: Parameters<PlanDataSource["revokeGrants"]>[0]) =>
    "grantId" in match
      ? g.id === match.grantId
      : g.source === match.source && g.sourceRef === match.sourceRef && g.userId === match.userId;
  const source: PlanDataSource = {
    subscriptions: async (ids) => subscriptions.filter((s) => ids.includes(s.userId)),
    grants: async (userId) => grants.filter((g) => g.userId === userId && g.revokedAt === null),
    sponsoredGrants: async (sponsor) =>
      grants.filter(
        (g) => g.sponsorUserId === sponsor && g.source === "tutor-affiliate" && !g.revokedAt
      ),
    async insertGrant(row) {
      const existing = grants.find(
        (g) => g.source === row.source && g.sourceRef === row.sourceRef && g.userId === row.userId
      );
      if (existing) return { grant: existing, created: false };
      const created: PlanGrant = { ...row, id: uuid(++n), revokedAt: null, createdAt: at(0) };
      grants.push(created);
      return { grant: created, created: true };
    },
    async restoreGrant(id, terms) {
      const found = grants.find((g) => g.id === id)!;
      Object.assign(found, terms, { revokedAt: null });
      return found;
    },
    async revokeGrants(match, revokedAt) {
      const hits = grants.filter((g) => g.revokedAt === null && matches(g, match));
      for (const hit of hits) hit.revokedAt = revokedAt;
      return hits.length;
    },
    answeredQuestionCount: async () => init.answered ?? 0,
    satTestDate: async () => user.satTestDate,
    satDateMoves: async () => init.moves ?? [],
    // the Cohort's own SAT: resolve-cohort-sat.test.ts
    cohortSats: async () => ({ classDays: [], seatDays: {} }),
    testerPlan: async () => user.testerPlan,
    ...(init.hoursLeft === undefined
      ? {}
      : {
          privateHoursLeft: async () => {
            if (init.hoursLeft === "fail") throw new Error("down");
            return init.hoursLeft === true;
          },
        }),
    async saveTesterPlan(_userId, planId) {
      user.testerPlan = planId;
    },
  };
  return { source, grants, subscriptions, user };
}

export const planOf = (init: Parameters<typeof fakeSource>[0]) =>
  getPlan(STUDENT, fakeSource(init).source, NOW);
