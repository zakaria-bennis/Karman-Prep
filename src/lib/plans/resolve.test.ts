import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { canAccess } from "./access";
import { PLAN_ENTITLEMENTS } from "./catalog";
import {
  PlanGrantError,
  activeSponsoredCount,
  canManageStudent,
  canSponsorMore,
  getPlan,
  getUsage,
  grantPlan,
  recordPurchaseGrant,
  resolvePlan,
  revokeGrant,
  setTesterPlan,
  sponsoredStudentIds,
  TesterSwitchOffError,
  type PlanDataSource,
  type PlanGrant,
  type SubscriptionRecord,
} from "./resolve";
import { TESTER_PLAN_IDS, isTesterPlan, testerSwitchOn, type TesterPlanId } from "./tester";
import { NOW, at, STUDENT, TUTOR, sub, grant, fakeSource, planOf } from "./resolve.fake";

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests use a fake data source");
  },
}));

describe("getPlan", () => {
  it("gives the free plan to a user with nothing", async () => {
    const plan = await planOf({});
    expect(plan.planId).toBe("free");
    expect(plan.planIds).toEqual(["free"]);
    expect(plan.entitlements).toEqual(PLAN_ENTITLEMENTS.free);
    expect(plan.sources).toEqual([]);
  });

  it("counts active and trialing subscriptions", async () => {
    expect((await planOf({ subscriptions: [sub(STUDENT, "pro")] })).planId).toBe("pro");
    expect((await planOf({ subscriptions: [sub(STUDENT, "pro", "trialing")] })).planId).toBe("pro");
  });

  it("gives nothing for a Practice subscription: Practice is not sold (founder, 2026-12-20)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const plan = await planOf({ subscriptions: [sub(STUDENT, "practice")] });
    expect(plan.planId).toBe("free");
    expect(plan.sources).toEqual([]);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("remembers that an account has had a plan, whatever became of it", async () => {
    expect(await planOf({})).not.toHaveProperty("hadPlan");
    const over = await planOf({ subscriptions: [sub(STUDENT, "pro", "canceled")] });
    expect(over).toMatchObject({ planId: "free", hadPlan: true });
  });

  it("ignores canceled and incomplete subscriptions", async () => {
    for (const status of ["canceled", "incomplete"]) {
      expect((await planOf({ subscriptions: [sub(STUDENT, "pro", status)] })).planId).toBe("free");
    }
  });

  it("ends Pro as soon as its renewal fails, whatever Stripe says the period is, and brings it back once paid", async () => {
    expect((await planOf({ subscriptions: [sub(STUDENT, "pro", "past_due", 25)] })).planId).toBe(
      "free"
    );
    expect((await planOf({ subscriptions: [sub(STUDENT, "pro", "past_due", -1)] })).planId).toBe(
      "free"
    );
    expect((await planOf({ subscriptions: [sub(STUDENT, "pro", "active", 25)] })).planId).toBe(
      "pro"
    );
  });

  it("keeps a tutor's students on their plan for three days after the tutor's payment fails", async () => {
    // a month not paid for that ends in 30 days began yesterday, or a little before
    for (const [ends, planId] of [
      [30, "practice"],
      [25, "free"],
    ] as const) {
      const plan = await planOf({
        subscriptions: [sub(TUTOR, "tutor-affiliate", "past_due", ends)],
        grants: [grant(STUDENT, "practice", "tutor-affiliate")],
      });
      expect(plan.planId).toBe(planId);
    }
  });

  it("ignores an active subscription with an unknown plan id, with a warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await planOf({ subscriptions: [sub(STUDENT, "elite")] })).planId).toBe("free");
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("gives a school student their own practice plan", async () => {
    const plan = await planOf({ grants: [grant(STUDENT, "practice", "school")] });
    expect(plan.planId).toBe("practice");
    expect(plan.sources[0]?.kind).toBe("school");
    expect(plan.entitlements).toEqual(PLAN_ENTITLEMENTS.practice);
  });

  it("gives an affiliate student practice while the tutor's subscription is active", async () => {
    const plan = await planOf({
      subscriptions: [sub(TUTOR, "tutor-affiliate")],
      grants: [grant(STUDENT, "practice", "tutor-affiliate")],
    });
    expect(plan.planId).toBe("practice");
    expect(plan.sources[0]).toMatchObject({ kind: "tutor-affiliate", sponsorUserId: TUTOR });
  });

  it.each([
    ["canceled", [sub(TUTOR, "tutor-affiliate", "canceled")]],
    ["a payment that failed over three days ago", [sub(TUTOR, "tutor-affiliate", "past_due", 20)]],
    ["a different plan", [sub(TUTOR, "pro")]],
    ["no subscription", []],
  ])("drops an affiliate grant when the tutor has %s", async (_label, subscriptions) => {
    const plan = await planOf({
      subscriptions,
      grants: [grant(STUDENT, "practice", "tutor-affiliate")],
    });
    expect(plan.planId).toBe("free");
  });

  it("ignores expired, revoked and not-yet-started grants", async () => {
    const grants = [
      grant(STUDENT, "cohort", "purchase", { expiresAt: at(-1), startsAt: at(-400) }),
      grant(STUDENT, "pro", "admin", { revokedAt: at(-1) }),
      grant(STUDENT, "practice", "school", { startsAt: at(2) }),
    ];
    const plan = resolvePlan({
      userId: STUDENT,
      subscriptions: [],
      grants,
      satTestDate: null,
      now: NOW,
    });
    expect(plan.planId).toBe("free");
    expect(plan.sources).toEqual([]);
  });

  it("gives the most generous source: an affiliate student who buys pro gets pro", async () => {
    const plan = await planOf({
      subscriptions: [sub(TUTOR, "tutor-affiliate"), sub(STUDENT, "pro")],
      grants: [grant(STUDENT, "practice", "tutor-affiliate")],
    });
    expect(plan.planId).toBe("pro");
    expect(plan.planIds).toEqual(["pro", "practice"]);
    expect(plan.entitlements).toEqual(PLAN_ENTITLEMENTS.pro);
  });

  it.each(["cohort", "private-10", "private-20"] as const)(
    "gives %s the mastery pool and video explanations",
    async (planId) => {
      const plan = await planOf({ grants: [grant(STUDENT, planId, "purchase")] });
      expect(plan.planId).toBe(planId);
      expect(canAccess(plan, "pool:mastery")).toBe(true);
      expect(canAccess(plan, "explanations:video")).toBe(true);
      expect(canAccess(plan, "tutor-admin")).toBe(false);
    }
  );

  describe("Private packages alongside another plan", () => {
    const hoursFor = (planId: "private-10" | "private-20", ref: string) =>
      grant(STUDENT, planId, "purchase", { sourceRef: ref });

    // A Cohort student cannot buy hours (founder, 2026-12-02); if such a pair ever exists in the data,
    // the student still shows as Cohort.
    it("keeps a Cohort student on the Cohort if they ever hold a package too", async () => {
      const plan = await planOf({
        grants: [grant(STUDENT, "cohort", "purchase"), hoursFor("private-10", "cs_hours")],
      });
      expect(plan.planId).toBe("cohort");
      expect(plan.planIds).toEqual(["cohort", "private-10"]);
      expect(plan.entitlements).toEqual(PLAN_ENTITLEMENTS.cohort);
    });

    it("keeps a Private student Private when they buy more, on the larger package", async () => {
      const plan = await planOf({
        grants: [grant(STUDENT, "private-10", "purchase"), hoursFor("private-20", "cs_more")],
      });
      expect(plan.planId).toBe("private-20");
    });

    it.each(["practice", "pro"] as const)(
      "makes a student on %s who buys hours a Private student, with nothing less than Pro",
      async (held) => {
        // Pro is a subscription; Practice comes from a school or a tutor's code
        const plan = await planOf({
          subscriptions: held === "pro" ? [sub(STUDENT, "pro")] : [],
          grants: [
            hoursFor("private-10", "cs_first"),
            ...(held === "practice" ? [grant(STUDENT, "practice", "school")] : []),
          ],
        });
        expect(plan.planId).toBe("private-10");
        expect(plan.planIds).toContain(held);
        expect(plan.entitlements).toEqual(PLAN_ENTITLEMENTS["private-10"]);
      }
    );
  });

  it("gives the tutor-affiliate subscriber pro access and tutor-admin rights", async () => {
    const plan = await getPlan(
      TUTOR,
      fakeSource({ subscriptions: [sub(TUTOR, "tutor-affiliate")] }).source,
      NOW
    );
    expect(plan.planId).toBe("tutor-affiliate");
    expect(canAccess(plan, "tutor-admin")).toBe(true);
    expect(canAccess(plan, "pool:mastery")).toBe(true);
    expect(plan.entitlements.maxSponsoredStudents).toBe(40);
  });

  it("rejects an empty user id", async () => {
    await expect(getPlan(" ", fakeSource().source, NOW)).rejects.toBeInstanceOf(ZodError);
  });
});

describe("getUsage", () => {
  it("feeds the free limits", async () => {
    const { source } = fakeSource({ answered: 50 });
    const usage = await getUsage(STUDENT, undefined, source);
    expect(usage).toEqual({ questionsAnswered: 50 });
    const plan = await getPlan(STUDENT, source, NOW);
    expect(canAccess(plan, "question:new", usage)).toBe(false);
    expect(canAccess(plan, "question:new", { ...usage, questionsAnswered: 49 })).toBe(true);
  });
});

describe("the day Free counts from, once a school's time has ended", () => {
  const DAY = "2020-01-01T00:00:00.000Z";
  const school = (over: Partial<PlanGrant> = {}): PlanGrant => ({
    id: "00000000-0000-4000-8000-0000000000aa",
    userId: STUDENT,
    planId: "practice",
    source: "school",
    sourceRef: "a-school",
    sponsorUserId: null,
    startsAt: "2019-01-01T00:00:00.000Z",
    expiresAt: DAY,
    revokedAt: null,
    createdAt: "2019-01-01T00:00:00.000Z",
    ...over,
  });
  const asked = async (grants: PlanGrant[], subscriptions: SubscriptionRecord[] = []) => {
    const freeFrom = vi.fn(async () => DAY as string | null);
    const { source } = fakeSource({ subscriptions });
    const plan = await getPlan(
      STUDENT,
      { ...source, everyGrant: async () => grants, freeFrom },
      NOW
    );
    return { from: plan.freeFrom, times: freeFrom.mock.calls.length };
  };

  it("is asked for on Free after a school's seat, a given up one too", async () => {
    expect(await asked([school()])).toEqual({ from: DAY, times: 1 });
    expect(await asked([school({ revokedAt: DAY })])).toEqual({ from: DAY, times: 1 });
  });
  it("is asked for no one else: never in a school, still in it, or on a plan of their own", async () => {
    const none = { from: undefined, times: 0 };
    expect(await asked([])).toEqual(none);
    expect(await asked([school({ expiresAt: null })])).toEqual(none);
    expect(await asked([school()], [sub(STUDENT, "pro")])).toEqual(none);
  });

  // a tutor's plan as its row stands today, and the student taken off ten days ago
  const tutored = (plan: Partial<SubscriptionRecord>, off: number | null = -10) =>
    asked(
      [grant(STUDENT, "practice", "tutor-affiliate", { revokedAt: off === null ? null : at(off) })],
      [{ ...sub(TUTOR, "tutor-affiliate"), createdAt: at(-200), ...plan }]
    );
  it("is asked for when a tutor whose plan ran took them off, though the plan ended since", async () => {
    const yes = { from: DAY, times: 1 };
    expect(await tutored({})).toEqual(yes);
    expect(await tutored({ status: "canceled", canceledAt: at(-3) })).toEqual(yes);
    // its free days, and a first payment that then failed
    const free = { createdAt: at(-15), trialEnd: at(-8), currentPeriodEnd: at(22) };
    expect(await tutored({ ...free, status: "past_due" })).toEqual(yes);
  });
  it("judges a plan that is paused or unpaid today by the day it stopped", async () => {
    const ask = async (status: string, stopped: number | null, fails = false) => {
      const { source } = fakeSource({
        subscriptions: [{ ...sub(TUTOR, "tutor-affiliate"), status, createdAt: at(-200) }],
      });
      const plan = await getPlan(
        STUDENT,
        {
          ...source,
          everyGrant: async () => [
            grant(STUDENT, "practice", "tutor-affiliate", { revokedAt: at(-10) }),
          ],
          freeFrom: async () => DAY,
          tutorPlanStoppedAt: async () => {
            if (fails) throw new Error("down");
            return stopped === null ? null : at(stopped);
          },
        },
        NOW
      );
      expect(plan.planId).toBe("free");
      return plan.freeFrom;
    };
    for (const status of ["paused", "unpaid"]) {
      // taken off while it still ran
      expect(await ask(status, -3)).toBe(DAY);
      // on Free already, when nothing says when it stopped, or when that can't be read
      expect(await ask(status, -20)).toBeUndefined();
      expect(await ask(status, null)).toBeUndefined();
      expect(await ask(status, -3, true)).toBeUndefined();
    }
  });
  it("gives no second 50 to one long on Free when the tutor whose plan had stopped takes them off", async () => {
    const none = { from: undefined, times: 0 };
    expect(await tutored({ status: "canceled", canceledAt: at(-60) })).toEqual(none);
    // not paid since a month ago
    expect(await tutored({ status: "past_due", currentPeriodEnd: at(1) })).toEqual(none);
    // the tutor came back after
    expect(await tutored({ createdAt: at(-2) })).toEqual(none);
    // still on the list of a tutor whose plan stopped
    expect(await tutored({ status: "canceled", canceledAt: at(-60) }, null)).toEqual(none);
  });
});

describe("purchase grants", () => {
  it("records a one-time purchase with no expiry, once per checkout session", async () => {
    const { source, grants } = fakeSource();
    const input = { userId: STUDENT, planId: "cohort" as const, checkoutSessionId: "cs_test_1" };
    const first = await recordPurchaseGrant(input, source, NOW);
    expect(first.status).toBe("created");
    expect(first.grant).toMatchObject({
      planId: "cohort",
      source: "purchase",
      sourceRef: "cs_test_1",
      startsAt: NOW.toISOString(),
      expiresAt: null,
    });
    const retry = await recordPurchaseGrant(input, source, NOW);
    expect(retry.status).toBe("existing");
    expect(retry.grant.id).toBe(first.grant.id);
    expect(grants).toHaveLength(1);
  });

  it("dates the grant from the purchase time when given", async () => {
    const { source } = fakeSource();
    const result = await recordPurchaseGrant(
      {
        userId: STUDENT,
        planId: "private-20",
        checkoutSessionId: "cs_test_2",
        purchasedAt: "2026-10-01T00:00:00Z",
      },
      source,
      NOW
    );
    expect(result.grant).toMatchObject({ startsAt: "2026-10-01T00:00:00.000Z", expiresAt: null });
  });

  it("records a Private package with no end: its date stays freely changeable while the SAT is ahead", async () => {
    const sold = await recordPurchaseGrant(
      { userId: STUDENT, planId: "private-10", checkoutSessionId: "cs_test_5" },
      fakeSource({ satTestDate: "2026-12-05" }).source,
      NOW
    );
    expect(sold.grant.expiresAt).toBeNull();
  });

  it.each(["pro", "practice", "free", "platinum", ""])(
    "refuses plan id %j for a purchase",
    async (planId) => {
      await expect(
        recordPurchaseGrant(
          { userId: STUDENT, planId: planId as "cohort", checkoutSessionId: "cs_test_3" },
          fakeSource().source,
          NOW
        )
      ).rejects.toBeInstanceOf(ZodError);
    }
  );

  it("never restores a refunded purchase on a webhook retry", async () => {
    const { source } = fakeSource();
    const input = { userId: STUDENT, planId: "cohort" as const, checkoutSessionId: "cs_test_4" };
    await recordPurchaseGrant(input, source, NOW);
    expect(
      await revokeGrant({ source: "purchase", sourceRef: "cs_test_4", userId: STUDENT }, source)
    ).toBe(1);
    const retry = await recordPurchaseGrant(input, source, NOW);
    expect(retry.status).toBe("existing");
    expect(retry.grant.revokedAt).not.toBeNull();
    expect((await getPlan(STUDENT, source, NOW)).planId).toBe("free");
  });
});

describe("purchase access ends with the SAT date", () => {
  const cohort = (extra: Partial<PlanGrant> = {}) => grant(STUDENT, "cohort", "purchase", extra);
  const planAt = async (source: PlanDataSource, iso: string) =>
    (await getPlan(STUDENT, source, new Date(iso))).planId;

  it("stays open while the student has no SAT date", async () => {
    const plan = await planOf({ grants: [cohort()], satTestDate: null });
    expect(plan.planId).toBe("cohort");
    expect(plan.sources[0]?.endsAt).toBeNull();
  });

  it("stays open through the SAT day itself", async () => {
    const { source } = fakeSource({ grants: [cohort()], satTestDate: "2026-11-08" });
    const plan = await getPlan(STUDENT, source, NOW);
    expect(plan.planId).toBe("cohort");
    expect(plan.sources[0]?.endsAt).toBe("2026-11-09T12:00:00.000Z");
    // 11:59 pm in Hawaii on the SAT day.
    expect(await planAt(source, "2026-11-09T09:59:00Z")).toBe("cohort");
  });

  it("closes the day after the SAT", async () => {
    expect((await planOf({ grants: [cohort()], satTestDate: "2026-11-07" })).planId).toBe("free");
    const { source } = fakeSource({ grants: [cohort()], satTestDate: "2026-11-08" });
    expect(await planAt(source, "2026-11-09T12:00:00Z")).toBe("free");
  });

  it("ends access once a SAT date set later is over", async () => {
    const { source, user } = fakeSource({ grants: [cohort()] });
    expect(await planAt(source, NOW.toISOString())).toBe("cohort");
    user.satTestDate = "2026-12-05";
    expect(await planAt(source, NOW.toISOString())).toBe("cohort");
    expect(await planAt(source, "2026-12-07T00:00:00Z")).toBe("free");
    // A date already past ends access at once.
    user.satTestDate = "2026-10-03";
    expect(await planAt(source, NOW.toISOString())).toBe("free");
  });

  it("a package paid after the SAT counts again once the next SAT date is set (founder, 2026-12-08)", async () => {
    // paid the day after the Dec 5 SAT, with that passed date still on the profile: no access yet
    const late = grant(STUDENT, "private-10", "purchase", { startsAt: "2026-12-06T15:00:00.000Z" });
    const { source, user } = fakeSource({ grants: [late], satTestDate: "2026-12-05" });
    expect(await planAt(source, "2026-12-06T16:00:00Z")).toBe("free");
    // the student sets the March SAT: the same purchase counts, through that SAT day, then ends
    user.satTestDate = "2027-03-06";
    expect(await planAt(source, "2026-12-06T16:00:00Z")).toBe("private-10");
    expect(await planAt(source, "2027-03-07T11:59:00Z")).toBe("private-10");
    expect(await planAt(source, "2027-03-07T12:00:00Z")).toBe("free");
  });

  it("ends at the grant's own expiry when that comes first", async () => {
    const plan = await planOf({
      grants: [cohort({ expiresAt: at(3) })],
      satTestDate: "2026-12-05",
    });
    expect(plan.sources[0]?.endsAt).toBe(at(3));
  });

  it("never ends school, tutor-affiliate or admin grants", async () => {
    const plan = await planOf({
      subscriptions: [sub(TUTOR, "tutor-affiliate")],
      grants: [
        cohort(),
        grant(STUDENT, "practice", "school"),
        grant(STUDENT, "practice", "tutor-affiliate"),
        grant(STUDENT, "pro", "admin"),
      ],
      satTestDate: "2026-10-03",
    });
    expect(plan.planId).toBe("pro");
    expect(plan.sources.map((s) => s.kind).sort()).toEqual(["admin", "school", "tutor-affiliate"]);
  });

  it("looks up the SAT date only for a user with a purchase", async () => {
    const { source } = fakeSource({ grants: [grant(STUDENT, "practice", "school")] });
    const lookup = vi.spyOn(source, "satTestDate");
    expect((await getPlan(STUDENT, source, NOW)).planId).toBe("practice");
    expect(lookup).not.toHaveBeenCalled();
  });
});

describe("grantPlan and revokeGrant", () => {
  const school = {
    userId: STUDENT,
    planId: "practice" as const,
    source: "school" as const,
    sourceRef: "school_license_1",
  };

  it("grants a school seat, revokes it, and restores it when granted again", async () => {
    const { source } = fakeSource();
    const created = await grantPlan(school, source, NOW);
    expect(created.status).toBe("created");
    expect((await getPlan(STUDENT, source, NOW)).planId).toBe("practice");

    expect(await revokeGrant({ grantId: created.grant.id }, source, NOW)).toBe(1);
    expect(await revokeGrant({ grantId: created.grant.id }, source, NOW)).toBe(0);
    expect((await getPlan(STUDENT, source, NOW)).planId).toBe("free");

    const restored = await grantPlan(school, source, NOW);
    expect(restored.status).toBe("restored");
    expect(restored.grant.id).toBe(created.grant.id);
    expect((await getPlan(STUDENT, source, NOW)).planId).toBe("practice");
  });

  it.each([
    ["an unknown plan id", { ...school, planId: "platinum" }],
    ["the free plan", { ...school, planId: "free" }],
    ["an unknown source", { ...school, source: "gift" }],
    ["a school seat on pro", { ...school, planId: "pro" }],
    ["a purchase of pro", { ...school, source: "purchase", planId: "pro" }],
    ["a sponsor on a school seat", { ...school, sponsorUserId: TUTOR }],
    ["an affiliate grant with no tutor", { ...school, source: "tutor-affiliate" }],
    [
      "a tutor sponsoring themselves",
      { ...school, source: "tutor-affiliate", userId: TUTOR, sponsorUserId: TUTOR },
    ],
    [
      "an expiry before the start",
      { ...school, startsAt: "2026-11-08T00:00:00Z", expiresAt: "2026-11-01T00:00:00Z" },
    ],
    ["an empty source ref", { ...school, sourceRef: " " }],
    ["an unknown field", { ...school, extra: true }],
  ])("refuses %s", async (_label, input) => {
    await expect(
      grantPlan(input as Parameters<typeof grantPlan>[0], fakeSource().source, NOW)
    ).rejects.toBeInstanceOf(ZodError);
  });

  it("refuses a revoke by a malformed grant id", async () => {
    await expect(revokeGrant({ grantId: "nope" }, fakeSource().source)).rejects.toBeInstanceOf(
      ZodError
    );
  });
});

describe("tutor-affiliate seats", () => {
  const affiliate = (userId: string, sourceRef = `redemption_${userId}`) => ({
    userId,
    planId: "practice" as const,
    source: "tutor-affiliate" as const,
    sourceRef,
    sponsorUserId: TUTOR,
  });
  const roster = (count: number) =>
    Array.from({ length: count }, (_, i) =>
      grant(`user_s${i}`, "practice", "tutor-affiliate", { sourceRef: `redemption_user_s${i}` })
    );

  it("caps a tutor at 40 students", async () => {
    const { source } = fakeSource({
      subscriptions: [sub(TUTOR, "tutor-affiliate")],
      grants: roster(39),
    });
    expect(await canSponsorMore(TUTOR, source, NOW)).toBe(true);
    expect((await grantPlan(affiliate("user_new"), source, NOW)).status).toBe("created");
    expect(await activeSponsoredCount(TUTOR, source, NOW)).toBe(40);
    expect(await canSponsorMore(TUTOR, source, NOW)).toBe(false);
    await expect(grantPlan(affiliate("user_41"), source, NOW)).rejects.toBeInstanceOf(
      PlanGrantError
    );
    // A retry for a student already on the roster still works at the cap.
    expect((await grantPlan(affiliate("user_new"), source, NOW)).status).toBe("existing");
  });

  it("frees a seat when a student is removed or their grant expires", async () => {
    const grants = roster(40);
    grants[0]!.expiresAt = at(-1);
    const { source } = fakeSource({ subscriptions: [sub(TUTOR, "tutor-affiliate")], grants });
    expect(await activeSponsoredCount(TUTOR, source, NOW)).toBe(39);
    await grantPlan(affiliate("user_new"), source, NOW);
    expect(await canSponsorMore(TUTOR, source, NOW)).toBe(false);
    await revokeGrant(
      { source: "tutor-affiliate", sourceRef: "redemption_user_s1", userId: "user_s1" },
      source,
      NOW
    );
    expect(await canSponsorMore(TUTOR, source, NOW)).toBe(true);
    expect(await sponsoredStudentIds(TUTOR, source, NOW)).not.toContain("user_s1");
  });

  it("refuses new students and admin rights when the tutor's subscription lapses", async () => {
    const { source } = fakeSource({
      subscriptions: [sub(TUTOR, "tutor-affiliate", "canceled")],
      grants: roster(3),
    });
    expect(await canSponsorMore(TUTOR, source, NOW)).toBe(false);
    expect(await canManageStudent(TUTOR, "user_s0", source, NOW)).toBe(false);
    await expect(grantPlan(affiliate("user_new"), source, NOW)).rejects.toBeInstanceOf(
      PlanGrantError
    );
  });

  it("gives tutor-admin rights over the tutor's own students only", async () => {
    const { source } = fakeSource({
      subscriptions: [sub(TUTOR, "tutor-affiliate")],
      grants: [...roster(2), grant("user_other", "practice", "school")],
    });
    expect(await canManageStudent(TUTOR, "user_s1", source, NOW)).toBe(true);
    expect(await canManageStudent(TUTOR, "user_other", source, NOW)).toBe(false);
  });
});

describe("the testing switch", () => {
  const LOCKED = { SITE_PASSWORD: "letmein" };
  const OPEN = {};

  it("is on only while the site lock has a password", () => {
    expect(testerSwitchOn(LOCKED)).toBe(true);
    expect(testerSwitchOn(OPEN)).toBe(false);
    expect(testerSwitchOn({ SITE_PASSWORD: "" })).toBe(false);
  });

  it("offers the five plans, Private as Private 10", () => {
    expect(TESTER_PLAN_IDS).toEqual(["free", "practice", "pro", "cohort", "private-10"]);
  });

  it("gives a tester exactly the plan they picked while the lock is on, up or down", async () => {
    const { source } = fakeSource({
      subscriptions: [sub(STUDENT, "pro")],
      testerPlan: "free",
    });
    const plan = await getPlan(STUDENT, source, NOW, LOCKED);
    expect(plan.planId).toBe("free");
    expect(plan.planIds).toEqual(["free"]);
    expect(plan.entitlements).toEqual(PLAN_ENTITLEMENTS.free);
    expect(isTesterPlan(plan)).toBe(true);

    for (const id of TESTER_PLAN_IDS) {
      await setTesterPlan(STUDENT, { planId: id }, source, LOCKED);
      const now = await getPlan(STUDENT, source, NOW, LOCKED);
      expect(now.planId).toBe(id);
      expect(now.entitlements).toEqual(PLAN_ENTITLEMENTS[id]);
    }
  });

  it("ignores a saved pick once the lock is off, so launch needs no code change", async () => {
    const { source } = fakeSource({
      grants: [grant(STUDENT, "practice", "school")],
      testerPlan: "pro",
    });
    const plan = await getPlan(STUDENT, source, NOW, OPEN);
    expect(plan.planId).toBe("practice");
    expect(isTesterPlan(plan)).toBe(false);
  });

  it("keeps the plan the student holds when the pick cannot be read", async () => {
    const { source } = fakeSource({ subscriptions: [sub(STUDENT, "pro")] });
    source.testerPlan = async () => {
      throw new Error("no table");
    };
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await getPlan(STUDENT, source, NOW, LOCKED)).planId).toBe("pro");
    error.mockRestore();
  });

  it("refuses to save while the lock is off", async () => {
    const { source, user } = fakeSource();
    await expect(setTesterPlan(STUDENT, { planId: "pro" }, source, OPEN)).rejects.toBeInstanceOf(
      TesterSwitchOffError
    );
    expect(user.testerPlan).toBeNull();
  });

  it("saves only the five plans", async () => {
    const { source, user } = fakeSource();
    for (const planId of ["private-20", "school", "tutor-affiliate", "gold", ""]) {
      await expect(
        setTesterPlan(STUDENT, { planId } as unknown as { planId: TesterPlanId }, source, LOCKED)
      ).rejects.toBeInstanceOf(ZodError);
    }
    await expect(
      setTesterPlan(
        STUDENT,
        { planId: "pro", extra: 1 } as unknown as { planId: TesterPlanId },
        source,
        LOCKED
      )
    ).rejects.toBeInstanceOf(ZodError);
    expect(user.testerPlan).toBeNull();
    const saved = await setTesterPlan(STUDENT, { planId: "cohort" }, source, LOCKED);
    expect(saved.planId).toBe("cohort");
    expect(user.testerPlan).toBe("cohort");
  });
});
