// The day Free's questions count from, and how many there are, as getPlan gives them (free-start.ts).
import { FREE_PLAN, SCHOOL_PLAN } from "@/lib/marketing/offer";
import { describe, expect, it, vi } from "vitest";
import { getPlan, type PlanGrant, type SubscriptionRecord } from "./resolve";
import { NOW, at, STUDENT, TUTOR, sub, grant, fakeSource } from "./resolve.fake";

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests use a fake data source");
  },
}));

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
  const asked = async (
    grants: PlanGrant[],
    subscriptions: SubscriptionRecord[] = [],
    ended = true
  ) => {
    const freeStart = vi.fn(async () => ({ from: DAY, ended }));
    const { source } = fakeSource({ subscriptions });
    const plan = await getPlan(
      STUDENT,
      { ...source, everyGrant: async () => grants, freeStart },
      NOW
    );
    return {
      from: plan.freeFrom,
      times: freeStart.mock.calls.length,
      limit: plan.entitlements.questionLimit,
    };
  };

  it("is asked for on Free after a school's seat, a given up one too", async () => {
    expect(await asked([school()])).toMatchObject({ from: DAY, times: 1 });
    expect(await asked([school({ revokedAt: DAY })])).toMatchObject({ from: DAY, times: 1 });
  });
  it("is asked for after a tutor's code, whose student has Free's own number", async () => {
    const code = school({ source: "tutor-affiliate", sponsorUserId: TUTOR, revokedAt: at(-10) });
    const plan = { ...sub(TUTOR, "tutor-affiliate"), createdAt: at(-200) };
    expect(await asked([code], [plan], false)).toEqual({
      from: DAY,
      times: 1,
      limit: FREE_PLAN.questionLimit,
    });
  });
  it("opens as many questions as offer.ts says a school's end brings", async () => {
    expect((await asked([school()])).limit).toBe(SCHOOL_PLAN.newQuestions);
    expect(SCHOOL_PLAN.newQuestions).toBe(50);
  });
  it("is asked for no one else: never in a school, still in it, or on a plan of their own", async () => {
    const none = { from: undefined, times: 0 };
    expect(await asked([])).toMatchObject(none);
    expect(await asked([school({ expiresAt: null })])).toMatchObject(none);
    expect(await asked([school()], [sub(STUDENT, "pro")])).toMatchObject(none);
  });

  // a tutor's plan as its row stands today, and the student taken off ten days ago
  const tutored = (plan: Partial<SubscriptionRecord>, off: number | null = -10) =>
    asked(
      [grant(STUDENT, "practice", "tutor-affiliate", { revokedAt: off === null ? null : at(off) })],
      [{ ...sub(TUTOR, "tutor-affiliate"), createdAt: at(-200), ...plan }]
    );
  it("is asked for when a tutor whose plan ran took them off, though the plan ended since", async () => {
    const yes = { from: DAY, times: 1 };
    expect(await tutored({})).toMatchObject(yes);
    expect(await tutored({ status: "canceled", canceledAt: at(-3) })).toMatchObject(yes);
    // its free days, and a first payment that then failed
    const free = { createdAt: at(-15), trialEnd: at(-8), currentPeriodEnd: at(22) };
    expect(await tutored({ ...free, status: "past_due" })).toMatchObject(yes);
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
          freeStart: async () => ({ from: DAY, ended: false }),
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
    expect(await tutored({ status: "canceled", canceledAt: at(-60) })).toMatchObject(none);
    // not paid since a month ago
    expect(await tutored({ status: "past_due", currentPeriodEnd: at(1) })).toMatchObject(none);
    // the tutor came back after
    expect(await tutored({ createdAt: at(-2) })).toMatchObject(none);
    // still on the list of a tutor whose plan stopped
    expect(await tutored({ status: "canceled", canceledAt: at(-60) }, null)).toMatchObject(none);
  });
});
