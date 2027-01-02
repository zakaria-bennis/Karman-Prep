// The guarantee claim after access ends (independent review of PR 525, 2026-12-09): the claim is made
// within GUARANTEE.claimDays days of the SAT, so it must not end with the plan.
import { memorySupabase } from "@/test/memory-supabase";
import { supabasePlanDataSource } from "./supabase-source";
import { describe, expect, it, vi } from "vitest";
import { GUARANTEE } from "@/lib/marketing/offer";
import {
  claimPlanOf,
  claimPurchaseOf,
  claimPurchasesOf,
  getClaimPlan,
  getClaimPurchases,
  getClaimState,
  heldCohortPurchase,
} from "./claim-window";
import { isClaimOpen } from "./purchase-access";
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
  claimPlanOf({
    userId: STUDENT,
    grants,
    satTestDate,
    cohortSats: { classDays: cohortSat ? [cohortSat] : [], seatDays: {} },
    now,
  });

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

// The Settings Scholarship folder: visibility only, with no closing day until the founder gives the
// score-release number (orchestrator ruling, 2026-12-09). It errs toward the payer.
describe("the Scholarship folder after the Cohort", () => {
  const held = (grants: PlanGrant[], now: Date) => heldCohortPurchase(STUDENT, grants, now);

  it("stays for a Cohort buyer the day after the SAT, on day 61, and a year on", () => {
    expect(held([grant("cohort")], on(addDays(SAT, 1)))).toBe(true);
    expect(held([grant("cohort")], on(addDays(LAST, 1)))).toBe(true);
    expect(held([grant("cohort")], on(addDays(SAT, 365)))).toBe(true);
  });

  it("is not there for a Private student, a refunded Cohort, an admin grant, or no purchase", () => {
    const now = on(addDays(SAT, 1));
    expect(held([grant("private-10"), grant("private-20")], now)).toBe(false);
    expect(held([grant("cohort", { revokedAt: "2027-01-01T00:00:00Z" })], now)).toBe(false);
    expect(held([{ ...grant("cohort"), source: "admin" }], now)).toBe(false);
    expect(held([], now)).toBe(false);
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
      cohortSats: async (_id, refs) => {
        asked.push([...refs]);
        return { classDays: cohortSat ? [cohortSat] : [], seatDays: {} };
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

  it("reads the claim and the Scholarship folder together", async () => {
    const day61 = on(addDays(LAST, 1));
    const cohort = source([grant("cohort")], "2027-06-05", SAT).s;
    expect(await getClaimState(STUDENT, cohort, on(addDays(SAT, 1)))).toEqual({
      plan: "cohort",
      heldCohort: true,
      bought: true,
    });
    expect(await getClaimState(STUDENT, cohort, day61)).toEqual({
      plan: null,
      heldCohort: true,
      bought: true,
    });
    const priv = source([grant("private-10")], SAT, null).s;
    expect(await getClaimState(STUDENT, priv, day61)).toEqual({
      plan: null,
      heldCohort: false,
      bought: true,
    });
    expect(await getClaimState(STUDENT, source([], SAT, null).s, day61)).toEqual({
      plan: null,
      heldCohort: false,
      bought: false,
    });
  });

  it("looks the Cohort SAT up from the current purchases only, as the plan does", async () => {
    const refunded = grant("cohort", {
      id: "g-old",
      sourceRef: "cs_refunded",
      revokedAt: "2026-12-05T00:00:00Z",
    });
    const { s, asked } = source([refunded, grant("cohort")], "2027-06-05", SAT);
    await getClaimPlan(STUDENT, s, on(addDays(SAT, 1)));
    expect(asked.at(-1)).toEqual(["cs_cohort"]);
  });

  it("with no SAT date at all, the claim is open, as the purchase itself is (purchase-access.ts)", async () => {
    const { s } = source([grant("cohort")], null, null);
    expect(await getClaimPlan(STUDENT, s, on("2027-09-01"))).toBe("cohort");
    expect(planOn([grant("private-10")], null, on("2027-09-01"))).toBe("private-10");
  });

  it("makes no SAT reads for a student with no taught purchase", async () => {
    const { s, asked } = source([], SAT, SAT);
    expect(await getClaimPlan(STUDENT, s, on(SAT))).toBeNull();
    expect(asked).toEqual([]);
  });
});

describe("the claim window keeps its own cohort's SAT (review of PR 544)", () => {
  it("a purchase just past its SAT, access closed but still current, is dated by that SAT through day 60", async () => {
    // bought in December for the March cohort; the class's SAT is the only cohort SAT known
    const g = grant("cohort");
    const after = on(addDays(SAT, 1));
    expect(planOn([g], null, after, SAT)).toBe("cohort");
    expect(planOn([g], null, on(LAST), SAT)).toBe("cohort");
    expect(planOn([g], null, on(addDays(LAST, 1)), SAT)).toBeNull();
    // the plan itself has closed: the purchase is still "current", only its access is over
    const s: PlanDataSource = {
      subscriptions: async () => [],
      grants: async () => [g],
      sponsoredGrants: async () => [],
      insertGrant: async () => {
        throw new Error("not used");
      },
      restoreGrant: async () => {
        throw new Error("not used");
      },
      revokeGrants: async () => 0,
      answeredQuestionCount: async () => 0,
      satTestDate: async () => null,
      cohortSats: async () => ({ classDays: [SAT], seatDays: {} }),
      testerPlan: async () => null,
      saveTesterPlan: async () => {},
    };
    expect((await getPlan(STUDENT, s, after)).planId).toBe("free");
    expect(await getClaimPlan(STUDENT, s, after)).toBe("cohort");
  });

  it("an old class whose SAT had passed before the purchase never dates its claim", () => {
    // last fall's class; the Cohort bought again in December follows the saved March date
    const again = grant("cohort", { startsAt: "2026-12-09T15:00:00Z" });
    expect(planOn([again], SAT, on(addDays(SAT, 1)), "2026-11-07")).toBe("cohort");
    expect(planOn([again], SAT, on(addDays(LAST, 1)), "2026-11-07")).toBeNull();
  });
});

describe("the claim window follows the plan's SAT (review of PR 571)", () => {
  const sats = (classDays: string[], seatDays: Record<string, string> = {}) => ({
    classDays,
    seatDays,
  });
  const claimAt = (
    g: PlanGrant,
    cohortSats: ReturnType<typeof sats>,
    satTestDate: string | null,
    now: Date
  ) => claimPlanOf({ userId: STUDENT, grants: [g], satTestDate, cohortSats, now });

  it("a purchase at 11 pm Central the Friday before is dated by that Saturday's SAT", () => {
    const g = grant("cohort", { startsAt: "2027-03-06T05:00:00Z" });
    // an old saved date would have closed it on day 61 after last fall
    expect(claimAt(g, sats([SAT]), "2026-11-07", on(LAST))).toBe("cohort");
    expect(claimAt(g, sats([SAT]), "2026-11-07", on(addDays(LAST, 1)))).toBeNull();
  });

  it("a seat paid in November, claimed after the March SAT, no saved date: 60 days from that SAT", () => {
    const g = grant("cohort", {
      sourceRef: "reservation:seat-nov",
      startsAt: "2027-03-10T15:00:00Z",
    });
    const own = sats([], { "reservation:seat-nov": SAT });
    expect(claimAt(g, own, null, on(addDays(SAT, 4)))).toBe("cohort");
    expect(claimAt(g, own, null, on(LAST))).toBe("cohort");
    expect(claimAt(g, own, null, on(addDays(LAST, 1)))).toBeNull();
  });
});

describe("what the claim is for", () => {
  it("is the purchase with its own SAT day, for as long as the claim is open", () => {
    const of = (now: Date) =>
      claimPurchaseOf({
        userId: STUDENT,
        grants: [grant("cohort")],
        satTestDate: null,
        cohortSats: { classDays: [SAT], seatDays: {} },
        now,
      } as Parameters<typeof claimPurchaseOf>[0]);
    expect(of(on(LAST))).toEqual({
      id: "g-cohort",
      ref: grant("cohort").sourceRef,
      plan: "cohort",
      satDay: SAT,
      boughtAt: "2026-12-01T00:00:00Z",
      paidSat: null,
    });
    expect(of(on(addDays(LAST, 1)))).toBeNull();
  });
});

describe("the class they last sat in decides a claim's SAT", () => {
  const MAY = "2027-05-01";
  const of = (cohortSats: { classDays: string[]; seatedDays?: string[] }) =>
    claimPurchasesOf({
      userId: STUDENT,
      grants: [grant("cohort", { sourceRef: "cs_may" })],
      satTestDate: null,
      cohortSats: { seatDays: { cs_may: MAY }, ...cohortSats },
      now: on("2027-04-01"),
    });

  it("also when it is earlier than the one paid for, or they were taken out of it since", () => {
    expect(of({ classDays: [SAT] })).toMatchObject([{ satDay: SAT, paidSat: MAY }]);
    expect(of({ classDays: [], seatedDays: [MAY, SAT] })).toMatchObject([{ satDay: SAT }]);
    // a class that was over before this was bought is another program's
    expect(of({ classDays: ["2026-11-07"] })).toMatchObject([{ satDay: MAY }]);
  });
});

it("reads the class they last sat in, left since or not", async () => {
  const seat = (cohort_id: string, joined_at: string) => ({
    cohort_id,
    user_id: "u1",
    joined_at,
    left_at: "2027-03-20T00:00:00Z",
  });
  const db = memorySupabase({
    users: [{ id: "u1", clerk_id: STUDENT }],
    cohorts: [
      { id: "k1", tier: "small_group", sat_date: "2027-05-01" },
      { id: "k2", tier: "small_group", sat_date: SAT },
    ],
    cohort_members: [seat("k2", "2027-01-20T00:00:00Z"), seat("k1", "2027-01-02T00:00:00Z")],
    seat_reservations: [],
  }).client as never;
  expect(await supabasePlanDataSource(db).cohortSats(STUDENT, [])).toEqual({
    classDays: [],
    seatedDays: ["2027-05-01", SAT],
    seatDays: {},
  });
});

describe("a taught plan refunded in full", () => {
  it("was still bought, so the page with the claim's answer stays", async () => {
    const refunded = grant("cohort", { revokedAt: "2027-04-01T00:00:00Z" });
    const source = {
      grants: async () => [],
      everyGrant: async () => [refunded],
    } as unknown as PlanDataSource;
    expect(await getClaimState(STUDENT, source, on("2027-04-02"))).toEqual({
      plan: null,
      heldCohort: false,
      bought: true,
    });
  });
});

describe("two Cohorts bought (2026-12-31)", () => {
  const JUNE = "2027-06-05";
  const first = grant("cohort", { id: "g1", sourceRef: "cs_march" });
  const next = grant("cohort", {
    id: "g2",
    sourceRef: "cs_june",
    startsAt: "2027-03-20T15:00:00Z",
  });
  const seatDays = { cs_march: SAT, cs_june: JUNE };
  const ask = (now: Date, classDays: string[], days: Record<string, string> = seatDays) =>
    claimPurchasesOf({
      userId: STUDENT,
      grants: [first, next],
      satTestDate: null,
      cohortSats: { classDays, seatDays: days },
      now,
    }).map((p) => [p.id, p.satDay]);

  it("buying the next one leaves the claim on the first open, and first, through its own day 60", () => {
    // placed in the June class already
    expect(ask(on("2027-04-01"), [JUNE])).toEqual([
      ["g1", SAT],
      ["g2", JUNE],
    ]);
    expect(ask(on(LAST), [JUNE])[0]).toEqual(["g1", SAT]);
    expect(ask(on(addDays(LAST, 1)), [JUNE])).toEqual([["g2", JUNE]]);
  });

  it("knows the first one's SAT when the second names no program yet", () => {
    expect(ask(on("2027-04-01"), [JUNE], { cs_march: SAT })).toEqual([
      ["g1", SAT],
      ["g2", JUNE],
    ]);
  });

  it("keeps the class they were moved to for the first, once they sit in the next one's", () => {
    const [MAY, AUGUST] = ["2027-05-01", "2027-08-28"];
    const days = claimPurchasesOf({
      userId: STUDENT,
      grants: [first, { ...next, startsAt: "2027-06-10T15:00:00Z" }],
      satTestDate: null,
      cohortSats: {
        classDays: [AUGUST],
        seatedDays: [MAY, JUNE, AUGUST],
        seatDays: { cs_march: MAY, cs_june: AUGUST },
      },
      now: on("2027-07-15"),
    }).map((p) => [p.id, p.satDay]);
    // past day 60 of the May SAT, and inside June's
    expect(days).toEqual([
      ["g1", JUNE],
      ["g2", AUGUST],
    ]);
  });

  it("still follows a student moved to a later class", () => {
    const moved = claimPurchasesOf({
      userId: STUDENT,
      grants: [first],
      satTestDate: null,
      cohortSats: { classDays: [JUNE], seatDays: { cs_march: SAT } },
      now: on("2027-04-01"),
    });
    expect(moved.map((p) => p.satDay)).toEqual([JUNE]);
  });

  it("dates a report sent before the second was bought by the first", async () => {
    const source = {
      grants: async () => [first, next],
      satTestDate: async () => null,
      cohortSats: async (_id: string, refs: readonly string[]) => ({
        classDays: [JUNE],
        seatDays: Object.fromEntries(
          Object.entries(seatDays).filter(([ref]) => refs.includes(ref))
        ),
      }),
    } as unknown as PlanDataSource;
    expect(await getClaimPurchases(STUDENT, source, on("2027-03-15"))).toMatchObject([
      { id: "g1", satDay: SAT },
    ]);
  });
});
