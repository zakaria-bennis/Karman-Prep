// D-2 (founder, 2026-12-09: "for cohorts, it ends when their cohort SAT date arrives"): a Cohort
// purchase ends with its own SAT (cohort-sat.ts), whatever date the student saves.
import { describe, expect, it, vi } from "vitest";
import type { GrantPlanId } from "./catalog";
import {
  getPlan,
  type GrantSource,
  type PlanDataSource,
  type PlanGrant,
  type SubscriptionRecord,
} from "./resolve";

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests use a fake data source");
  },
}));

const NOW = new Date("2026-11-08T12:00:00.000Z");
const STUDENT = "user_student";
const at = (days: number) => new Date(NOW.getTime() + days * 864e5).toISOString();

function sub(
  userId: string,
  planId: string,
  status = "active",
  periodEndDays = 30
): SubscriptionRecord {
  return {
    userId,
    planId,
    status,
    currentPeriodEnd: at(periodEndDays),
    stripeSubscriptionId: `sub_${planId}`,
  };
}

let n = 0;
function grant(
  userId: string,
  planId: GrantPlanId,
  source: GrantSource,
  extra: Partial<PlanGrant> = {}
): PlanGrant {
  n += 1;
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    userId,
    planId,
    source,
    sourceRef: `ref_${n}`,
    sponsorUserId: null,
    startsAt: at(-1),
    expiresAt: null,
    revokedAt: null,
    createdAt: at(-1),
    ...extra,
  };
}

/** A read-only source: the student's rows, their saved date and their Cohort's SAT. */
function fakeSource(init: {
  subscriptions?: SubscriptionRecord[];
  grants?: PlanGrant[];
  satTestDate?: string | null;
  /** The cohort SATs known for the student (cohortSatDays). */
  cohortSats?: string[];
}) {
  const user = { cohortRefsAsked: null as string[] | null };
  const no = async (): Promise<never> => {
    throw new Error("not used");
  };
  const source: PlanDataSource = {
    subscriptions: async (ids) => (init.subscriptions ?? []).filter((s) => ids.includes(s.userId)),
    grants: async (userId) =>
      (init.grants ?? []).filter((g) => g.userId === userId && !g.revokedAt),
    sponsoredGrants: async () => [],
    insertGrant: no,
    restoreGrant: no,
    revokeGrants: no,
    answeredQuestionCount: async () => 0,
    satTestDate: async () => init.satTestDate ?? null,
    async cohortSatDays(_userId, refs) {
      user.cohortRefsAsked = [...refs];
      return init.cohortSats ?? [];
    },
    testerPlan: async () => null,
    saveTesterPlan: no,
  };
  return { source, user };
}

describe("the Cohort ends with its own SAT (founder, 2026-12-09)", () => {
  const cohort = (extra: Partial<PlanGrant> = {}) => grant(STUDENT, "cohort", "purchase", extra);
  const planAt = async (source: PlanDataSource, iso: string) =>
    (await getPlan(STUDENT, source, new Date(iso))).planId;

  it("ends with the cohort's SAT when the student saved a later date", async () => {
    // a December cohort; the student also saved the March SAT
    const { source } = fakeSource({
      grants: [cohort()],
      satTestDate: "2027-03-06",
      cohortSats: ["2026-12-05"],
    });
    const plan = await getPlan(STUDENT, source, NOW);
    expect(plan.planId).toBe("cohort");
    expect(plan.sources[0]?.endsAt).toBe("2026-12-06T12:00:00.000Z");
    // through the cohort's SAT day everywhere, then over: the later saved date does not extend it
    expect(await planAt(source, "2026-12-06T11:59:00Z")).toBe("cohort");
    expect(await planAt(source, "2026-12-06T12:00:00Z")).toBe("free");
    expect(await planAt(source, "2027-01-15T12:00:00Z")).toBe("free");
  });

  it("ends with the cohort's SAT when the student has no saved date", async () => {
    const { source } = fakeSource({ grants: [cohort()], cohortSats: ["2026-12-05"] });
    expect((await getPlan(STUDENT, source, NOW)).sources[0]?.endsAt).toBe(
      "2026-12-06T12:00:00.000Z"
    );
    expect(await planAt(source, "2026-12-06T12:00:00Z")).toBe("free");
  });

  it("is not cut short by an earlier saved date", async () => {
    const { source } = fakeSource({
      grants: [cohort()],
      satTestDate: "2026-11-07",
      cohortSats: ["2026-12-05"],
    });
    expect(await planAt(source, NOW.toISOString())).toBe("cohort");
  });

  it("the day after, the student keeps whatever else they hold", async () => {
    const { source } = fakeSource({
      subscriptions: [sub(STUDENT, "practice", "active", 60)],
      grants: [cohort()],
      cohortSats: ["2026-12-05"],
    });
    expect(await planAt(source, "2026-12-05T18:00:00Z")).toBe("cohort");
    expect(await planAt(source, "2026-12-06T12:00:00Z")).toBe("practice");
  });

  it("asks only about Cohort purchases, by their checkout", async () => {
    const c = cohort({ sourceRef: "cs_test_cohort" });
    const { source, user } = fakeSource({
      grants: [c, grant(STUDENT, "private-10", "purchase"), grant(STUDENT, "pro", "admin")],
      satTestDate: "2027-03-06",
      cohortSats: ["2026-12-05"],
    });
    await getPlan(STUDENT, source, NOW);
    expect(user.cohortRefsAsked).toEqual(["cs_test_cohort"]);
  });

  it("does not look the Cohort's SAT up without a Cohort purchase", async () => {
    const { source, user } = fakeSource({ grants: [grant(STUDENT, "private-10", "purchase")] });
    await getPlan(STUDENT, source, NOW);
    expect(user.cohortRefsAsked).toBeNull();
  });

  it("leaves Private hours on the saved date", async () => {
    const { source } = fakeSource({
      grants: [grant(STUDENT, "private-10", "purchase")],
      satTestDate: "2027-03-06",
      cohortSats: ["2026-12-05"],
    });
    expect(await planAt(source, "2027-01-15T12:00:00Z")).toBe("private-10");
  });

  it("follows the saved date as before when the cohort's SAT is not known", async () => {
    const { source } = fakeSource({ grants: [cohort()], satTestDate: "2026-12-05" });
    expect(await planAt(source, "2026-12-06T12:00:00Z")).toBe("free");
  });
});

describe("an old class never dates a Cohort bought again (review of the admin's To place change)", () => {
  const OLD_SAT = "2026-11-07"; // last fall's class, its left_at never set
  const NEW_SAT = "2027-03-06"; // the SAT the family saved when buying again
  const planAt = async (source: PlanDataSource, iso: string) =>
    (await getPlan(STUDENT, source, new Date(iso))).planId;

  it("a signed-in purchase after the old class's SAT stays open until the new date", async () => {
    const bought = "2026-12-09T15:00:00.000Z";
    const { source } = fakeSource({
      grants: [grant(STUDENT, "cohort", "purchase", { startsAt: bought, createdAt: bought })],
      satTestDate: NEW_SAT,
      cohortSats: [OLD_SAT],
    });
    expect(await planAt(source, "2026-12-09T15:01:00Z")).toBe("cohort");
    expect(
      (await getPlan(STUDENT, source, new Date("2026-12-10T00:00:00Z"))).sources[0]?.endsAt
    ).toBe("2027-03-07T12:00:00.000Z");
    expect(await planAt(source, "2027-03-07T11:59:00Z")).toBe("cohort");
    expect(await planAt(source, "2027-03-07T12:00:00Z")).toBe("free");
  });

  it("a later class the student is placed in still beats the saved date", async () => {
    const bought = "2026-12-09T15:00:00.000Z";
    const { source } = fakeSource({
      grants: [grant(STUDENT, "cohort", "purchase", { startsAt: bought, createdAt: bought })],
      satTestDate: "2027-08-28",
      cohortSats: [OLD_SAT, NEW_SAT],
    });
    expect(await planAt(source, "2027-03-07T12:00:00Z")).toBe("free");
  });

  it("the normal case is unchanged: one class, one purchase, over at noon UTC the day after", async () => {
    const { source } = fakeSource({
      grants: [grant(STUDENT, "cohort", "purchase")],
      satTestDate: NEW_SAT,
      cohortSats: ["2026-12-05"],
    });
    expect(await planAt(source, "2026-12-06T11:59:00Z")).toBe("cohort");
    expect(await planAt(source, "2026-12-06T12:00:00Z")).toBe("free");
  });

  it("a purchase made on the class's SAT day follows the saved date", async () => {
    const bought = "2026-11-07T16:00:00.000Z";
    const { source } = fakeSource({
      grants: [grant(STUDENT, "cohort", "purchase", { startsAt: bought, createdAt: bought })],
      satTestDate: NEW_SAT,
      cohortSats: [OLD_SAT],
    });
    expect(await planAt(source, "2026-11-08T12:00:00Z")).toBe("cohort");
    expect(await planAt(source, "2027-03-07T12:00:00Z")).toBe("free");
  });

  it("with no saved date either, it stays open as any purchase with no SAT does (purchase-access.ts)", async () => {
    const bought = "2026-12-09T15:00:00.000Z";
    const { source } = fakeSource({
      grants: [grant(STUDENT, "cohort", "purchase", { startsAt: bought, createdAt: bought })],
      cohortSats: [OLD_SAT],
    });
    expect(await planAt(source, "2026-12-10T12:00:00Z")).toBe("cohort");
  });
});
