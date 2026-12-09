// The guarantee claim after access ends (independent review of PR 525, 2026-12-09): the claim is made
// within GUARANTEE.claimDays days of the SAT, so it must not end with the plan.
import { describe, expect, it, vi } from "vitest";
import { GUARANTEE } from "@/lib/marketing/offer";
import { claimPlanOf, getClaimPlan, isClaimOpen } from "./claim-window";
import { getPlan } from "./resolve";
import type { PlanDataSource, PlanGrant } from "./plan-data";

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests use a fake data source");
  },
}));

const STUDENT = "user_student";
const SAT = "2027-03-06";
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** Noon in Central (18:00 UTC) on a day. */
const on = (day: string) => new Date(`${day}T18:00:00Z`);
const LAST = addDays(SAT, GUARANTEE.claimDays);

function grant(planId: PlanGrant["planId"], extra: Partial<PlanGrant> = {}): PlanGrant {
  return {
    id: `g-${planId}`,
    userId: STUDENT,
    planId,
    source: "purchase",
    sourceRef: `cs_${planId}`,
    sponsorUserId: null,
    startsAt: "2026-12-01T00:00:00Z",
    expiresAt: null,
    revokedAt: null,
    createdAt: "2026-12-01T00:00:00Z",
    ...extra,
  };
}

const planOn = (grants: PlanGrant[], satTestDate: string | null, now: Date, cohortSat?: string) =>
  claimPlanOf({ userId: STUDENT, grants, satTestDate, cohortSatDate: cohortSat ?? null, now });

describe("the claim window after the SAT", () => {
  it("is open the day after the SAT, when the plan itself has ended", () => {
    expect(isClaimOpen(SAT, on(addDays(SAT, 1)))).toBe(true);
    expect(planOn([grant("cohort")], SAT, on(addDays(SAT, 1)))).toBe("cohort");
  });

  it(`is open on day ${GUARANTEE.claimDays} after the SAT, through that day everywhere`, () => {
    expect(planOn([grant("cohort")], SAT, on(LAST))).toBe("cohort");
    // 11:59 pm in Hawaii on the last day
    expect(isClaimOpen(SAT, new Date(`${addDays(LAST, 1)}T09:59:00Z`))).toBe(true);
  });

  it(`is closed on day ${GUARANTEE.claimDays + 1}`, () => {
    expect(isClaimOpen(SAT, new Date(`${addDays(LAST, 1)}T12:00:00Z`))).toBe(false);
    expect(planOn([grant("cohort")], SAT, on(addDays(LAST, 1)))).toBeNull();
  });

  it("follows the Cohort's own SAT, not a later saved date", () => {
    // the cohort ended with the March SAT; the student saved June
    expect(planOn([grant("cohort")], "2027-06-05", on(addDays(LAST, 1)), SAT)).toBeNull();
    expect(planOn([grant("cohort")], "2027-06-05", on(LAST), SAT)).toBe("cohort");
  });

  it("a Private student's window follows their saved date", () => {
    expect(planOn([grant("private-10")], SAT, on(LAST))).toBe("private-10");
    expect(planOn([grant("private-20")], SAT, on(addDays(LAST, 1)))).toBeNull();
  });

  it("is nothing for a student who never held the Cohort or Private", () => {
    const pro: PlanGrant = { ...grant("pro"), source: "admin" };
    expect(planOn([], SAT, on(addDays(SAT, 1)))).toBeNull();
    expect(planOn([pro], SAT, on(addDays(SAT, 1)))).toBeNull();
  });

  it("is nothing for a refunded (revoked) purchase, or one given by an admin", () => {
    expect(
      planOn([grant("cohort", { revokedAt: "2027-01-01T00:00:00Z" })], SAT, on(addDays(SAT, 1)))
    ).toBeNull();
    expect(planOn([{ ...grant("cohort"), source: "admin" }], SAT, on(addDays(SAT, 1)))).toBeNull();
  });

  it("names the Cohort first when the student held both", () => {
    expect(planOn([grant("private-10"), grant("cohort")], SAT, on(addDays(SAT, 1)))).toBe("cohort");
  });
});

describe("getClaimPlan", () => {
  const source = (grants: PlanGrant[], sat: string | null, cohortSat: string | null) => {
    const asked: string[][] = [];
    const s: PlanDataSource = {
      subscriptions: async () => [],
      grants: async () => grants,
      sponsoredGrants: async () => [],
      insertGrant: async () => {
        throw new Error("not used");
      },
      restoreGrant: async () => {
        throw new Error("not used");
      },
      revokeGrants: async () => 0,
      answeredQuestionCount: async () => 0,
      satTestDate: async () => sat,
      cohortSatDate: async (_id, refs) => {
        asked.push([...refs]);
        return cohortSat;
      },
      testerPlan: async () => null,
      saveTesterPlan: async () => {},
    };
    return { s, asked };
  };

  it("reads the claim the day after the SAT, when getPlan already reads Free", async () => {
    const { s, asked } = source([grant("cohort")], "2027-06-05", SAT);
    const now = on(addDays(SAT, 1));
    expect((await getPlan(STUDENT, s, now)).planId).toBe("free");
    expect(await getClaimPlan(STUDENT, s, now)).toBe("cohort");
    expect(asked.at(-1)).toEqual(["cs_cohort"]);
  });

  it("makes no SAT reads for a student with no taught purchase", async () => {
    const { s, asked } = source([], SAT, SAT);
    expect(await getClaimPlan(STUDENT, s, on(SAT))).toBeNull();
    expect(asked).toEqual([]);
  });
});
