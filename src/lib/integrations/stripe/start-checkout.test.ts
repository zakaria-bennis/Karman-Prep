import { beforeEach, describe, expect, it, vi } from "vitest";
import { NEXT_PROGRAMS, PRO_TRIAL } from "@/lib/marketing/offer";

const db = vi.hoisted(() => ({
  me: null as null | { id: string; role: string; first_name?: string; last_name?: string },
  subs: [] as { stripe_customer_id: string | null; status: string; plan_id?: string }[],
  /** The parent's connected students (parent_student_links joined to users). */
  links: [] as { student: { id: string; clerk_id: string } }[],
  /** The student's place in the cohort being paid for, with that class (cohort_members joined). */
  seat: null as null | { cohort_id: string; cohort: Record<string, string | null> },
  seatError: null as null | { message: string },
}));
const client = vi.hoisted(() => ({
  createCheckoutSession: vi.fn(),
  createPlanPaySession: vi.fn(),
  findCustomer: vi.fn(),
  getCheckoutPrice: vi.fn(),
  getOrCreateCustomer: vi.fn(),
}));
const getPlan = vi.hoisted(() => vi.fn());
/** Who is on the Cohort, and which renewing plans a package would end. */
const rules = vi.hoisted(() => ({
  cohort: new Set<string>(),
  /** who paid for a Cohort seat already */
  bought: new Set<string>(),
  /** when each student's package sale ends (midnight Central as their SAT day starts) */
  saleEnds: new Map<string, Date>(),
  /** what the checkout says before paying about a plan the purchase ends */
  ends: null as string | null,
  /** what endsOnPaymentLine was asked: the student, the plan (a seat is the buyer's own) */
  asked: [] as unknown[],
}));

/** The checkout already open in another tab, if any (checkout/one-checkout.ts). */
const one = vi.hoisted(() => ({ openRenewal: vi.fn() }));

/** Whose Stripe customer an earlier plan was billed to. */
const payer = vi.hoisted(() => ({ is: true }));
const seats = vi.hoisted(() => ({ closeOpenSeats: vi.fn(async () => false) }));
vi.mock("@/lib/checkout/cohort-twice", () => seats);
vi.mock("@/lib/billing-portal/stripe", () => ({ isPayer: async () => payer.is }));
vi.mock("./client", () => client);
vi.mock("@/lib/checkout/one-checkout", () => one);
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => ({ primaryEmailAddress: { emailAddress: "mari@example.com" } }),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan }));
vi.mock("@/lib/plans/cohort-deposits", () => ({ classStartDay: async () => "2027-03-01" }));
vi.mock("server-only", () => ({}));
const hours = vi.hoisted(() => ({ toUse: vi.fn() }));
vi.mock("@/lib/checkout/private-hours", () => ({ hoursToUse: hours.toUse }));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async (clerkId: string) => rules.cohort.has(clerkId),
  boughtCohort: async (clerkId: string) => rules.bought.has(clerkId),
  packageSaleEndsFor: async (clerkId: string) => rules.saleEnds.get(clerkId) ?? null,
  billedPlanNames: async () => [],
  endsOnPaymentLine: async (...args: unknown[]) => ((rules.asked = args), rules.ends),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        order: () => query,
        maybeSingle: async () => ({
          data: table === "users" ? db.me : table === "cohort_members" ? db.seat : null,
          error: table === "cohort_members" ? db.seatError : null,
        }),
        then: (done: (value: unknown) => unknown) =>
          done({
            data:
              table === "subscriptions"
                ? db.subs
                : table === "parent_student_links"
                  ? db.links
                  : [],
            error: null,
          }),
      };
      return query;
    },
  }),
}));
import { allPrograms, notRunning } from "@/lib/reserve/programs";
import { cancelPath, startCheckout } from "./start-checkout";

const APP = "http://localhost:3000";
const TUTOR = { plan: "tutor-affiliate", term: "month" };
const PRO = { plan: "pro", term: "month" };
/** The addresses Stripe was given for the one checkout that opened. */
const sentTo = () => {
  const { successUrl, cancelUrl } = client.createCheckoutSession.mock.calls[0][0];
  return { successUrl, cancelUrl };
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_APP_URL", APP);
  db.me = null;
  db.subs = [];
  db.links = [];
  client.findCustomer.mockResolvedValue(null);
  client.getCheckoutPrice.mockResolvedValue({ id: "price_1" });
  client.getOrCreateCustomer.mockResolvedValue({ id: "cus_1" });
  client.createCheckoutSession.mockResolvedValue({ url: "https://checkout.stripe.com/x" });
  client.createPlanPaySession.mockResolvedValue({ id: "cs_test_own1234567" });
  getPlan.mockResolvedValue({ planId: "free", sources: [] });
  one.openRenewal.mockResolvedValue(null);
  rules.cohort = new Set();
  rules.bought = new Set();
  rules.saleEnds = new Map();
  Object.assign(db, { seat: null, seatError: null });
  hours.toUse.mockResolvedValue(null);
  vi.useRealTimers();
});

describe("Private hours and the Cohort (founder, 2026-12-02)", () => {
  const ANA = { id: "11111111-1111-4111-8111-111111111111", clerk_id: "user_ana" };
  const BEN = { id: "22222222-2222-4222-8222-222222222222", clerk_id: "user_ben" };

  it("refuses a Cohort student a package, before any payment", async () => {
    db.me = { id: "u1", role: "student" };
    rules.cohort = new Set(["user_1"]);
    for (const plan of ["private-10", "private-20"])
      expect(await startCheckout("user_1", { plan })).toMatchObject({
        ok: false,
        status: 409,
        error: "Private hours aren't offered with the Cohort.",
      });
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
  });

  it("refuses a parent buying for their Cohort student, picked or the only one", async () => {
    db.me = { id: "parent-uuid", role: "parent" };
    rules.cohort = new Set(["user_ana"]);
    db.links = [{ student: ANA }];
    expect(await startCheckout("user_parent", { plan: "private-10" })).toMatchObject({
      ok: false,
      redirect: "/dashboard/parent?page=account&said=cohort-hours",
    });
    db.links = [{ student: ANA }, { student: BEN }];
    expect(
      await startCheckout("user_parent", { plan: "private-10", forStudent: ANA.id })
    ).toMatchObject({ ok: false, error: "Private hours aren't offered with the Cohort." });
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
  });

  it("offers a parent's other student, with no picking when only one is left", async () => {
    db.me = { id: "parent-uuid", role: "parent" };
    rules.cohort = new Set(["user_ana"]);
    db.links = [{ student: ANA }, { student: BEN }];
    expect((await startCheckout("user_parent", { plan: "private-20" })).ok).toBe(true);
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({ userId: "user_ben" });
  });

  it("HIGH 2: refuses a package once its SAT date has passed, asking for the next date", async () => {
    db.me = { id: "u1", role: "student" };
    rules.saleEnds = new Map([["user_1", new Date("2026-12-05T06:00:00Z")]]);
    expect(await startCheckout("user_1", { plan: "private-10" })).toMatchObject({
      ok: false,
      redirect: "/dashboard/student?page=account&folder=plan&said=sat-date",
    });
    db.me = { id: "parent-uuid", role: "parent" };
    db.links = [{ student: BEN }];
    rules.saleEnds = new Map([["user_ben", new Date("2026-12-05T06:00:00Z")]]);
    expect(await startCheckout("user_parent", { plan: "private-10" })).toMatchObject({
      ok: false,
      redirect: "/dashboard/parent?page=account&said=sat-date-parent",
    });
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
  });

  describe("the payment page ends with the sale (founder, 2026-12-08)", () => {
    // the March 6, 2027 SAT: its sale ends at midnight Central as the day starts, 06:00 UTC
    const CUTOFF = Date.parse("2027-03-06T06:00:00Z");
    const before = (ms: number) => vi.setSystemTime(new Date(CUTOFF - ms));
    const H = 3_600_000;
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      db.me = { id: "u1", role: "student" };
      rules.saleEnds = new Map([["user_1", new Date(CUTOFF)]]);
    });

    it("25 hours before: opened with Stripe's own 24 hours (no expiry of ours)", async () => {
      before(25 * H);
      expect((await startCheckout("user_1", { plan: "private-10" })).ok).toBe(true);
      expect(client.createPlanPaySession.mock.calls[0][0]).not.toHaveProperty("expiresAt");
    });

    it("10 hours before: opened, and it stops taking payment at the cutoff", async () => {
      before(10 * H);
      expect((await startCheckout("user_1", { plan: "private-20" })).ok).toBe(true);
      expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
        expiresAt: CUTOFF / 1000,
      });
    });

    it("exactly 24 hours before: opened with Stripe's own 24 hours", async () => {
      before(24 * H);
      expect((await startCheckout("user_1", { plan: "private-10" })).ok).toBe(true);
      expect(client.createPlanPaySession.mock.calls[0][0]).not.toHaveProperty("expiresAt");
    });

    it("exactly 30 minutes before: opened, with the shortest expiry Stripe takes", async () => {
      before(30 * 60_000);
      expect((await startCheckout("user_1", { plan: "private-10" })).ok).toBe(true);
      expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
        expiresAt: (CUTOFF + 60_000) / 1000,
      });
    });

    it("20 minutes before, and on the SAT day: not opened, and back with no line (the date has not passed)", async () => {
      for (const ms of [20 * 60_000, -12 * H]) {
        before(ms);
        expect(await startCheckout("user_1", { plan: "private-10" })).toMatchObject({
          ok: false,
          status: 409,
          error: "That plan is not sold here",
          redirect: "/dashboard/student?page=account&folder=plan",
        });
      }
      expect(client.createPlanPaySession).not.toHaveBeenCalled();
    });

    it("the day after the SAT: back with the line asking for the next date", async () => {
      before(-30 * H); // Mar 7, 00:00 Central and later
      expect(await startCheckout("user_1", { plan: "private-10" })).toMatchObject({
        redirect: "/dashboard/student?page=account&folder=plan&said=sat-date",
      });
    });

    it("no SAT date: opened as before, with no expiry of ours", async () => {
      rules.saleEnds = new Map();
      before(10 * H);
      expect((await startCheckout("user_1", { plan: "private-10" })).ok).toBe(true);
      expect(client.createPlanPaySession.mock.calls[0][0]).not.toHaveProperty("expiresAt");
    });
  });

  it("refuses an admin, whose package would land on their own account", async () => {
    db.me = { id: "admin-uuid", role: "admin" };
    expect(await startCheckout("user_admin", { plan: "private-20" })).toMatchObject({
      ok: false,
      redirect: "/dashboard/parent?page=account&said=admin-view",
    });
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
  });

  it("writes no line about ending a plan onto the receipt before anything has ended", async () => {
    db.me = { id: "u1", role: "student" };
    await startCheckout("user_1", { plan: "private-10" });
    expect(client.createPlanPaySession.mock.calls[0][0]).not.toHaveProperty("receiptNote");
  });
});

describe("the tutor plan", () => {
  it("sends a new tutor to the page that makes the account a tutor's", async () => {
    expect(await startCheckout("user_1", TUTOR)).toEqual({
      ok: true,
      url: "https://checkout.stripe.com/x",
    });
    expect(sentTo()).toEqual({
      successUrl: `${APP}/tutors/welcome?from=stripe`,
      cancelUrl: `${APP}/for-tutors`,
    });
  });

  it("starts a first Pro plan with the free days, and a returning one without", async () => {
    db.me = { id: "u1", role: "student" };
    expect((await startCheckout("user_1", { plan: "pro", term: "quarter" })).ok).toBe(true);
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
      trialDays: PRO_TRIAL.days,
    });
    client.createPlanPaySession.mockClear();
    db.subs = [{ stripe_customer_id: "cus_9", status: "canceled" }];
    expect((await startCheckout("user_1", { plan: "pro", term: "quarter" })).ok).toBe(true);
    expect(client.createPlanPaySession.mock.calls[0][0]).not.toHaveProperty("trialDays");
  });

  it("a second tab gets the checkout already open, not another one (reliability B3)", async () => {
    db.me = { id: "u1", role: "student" };
    one.openRenewal.mockResolvedValue({ id: "cs_test_first123456" });
    expect(await startCheckout("user_1", PRO)).toEqual({
      ok: true,
      url: "/checkout/pay?s=cs_test_first123456",
    });
    expect(one.openRenewal.mock.calls[0][0]).toMatchObject({
      customerId: "cus_1",
      spec: { planId: "pro", term: "month" },
      trialDays: PRO_TRIAL.days,
    });
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
    db.me = { id: "t1", role: "affiliate_tutor" };
    one.openRenewal.mockResolvedValue({ id: "cs_t", url: "https://checkout.stripe.com/first" });
    expect(await startCheckout("user_t", TUTOR)).toEqual({
      ok: true,
      url: "https://checkout.stripe.com/first",
    });
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
  });

  it("another private package is a real purchase: always its own checkout", async () => {
    db.me = { id: "u1", role: "student" };
    one.openRenewal.mockResolvedValue({ id: "cs_test_first123456" });
    expect((await startCheckout("user_1", { plan: "private-10" })).ok).toBe(true);
    expect(one.openRenewal).not.toHaveBeenCalled();
    expect(client.createPlanPaySession).toHaveBeenCalledTimes(1);
  });

  it("never puts a student's own plan on the parent's card that paid for the last one", async () => {
    db.me = { id: "u1", role: "student" };
    db.subs = [{ stripe_customer_id: "cus_mum", status: "canceled" }];
    client.getOrCreateCustomer.mockResolvedValue({ id: "cus_own" });
    payer.is = false;
    expect((await startCheckout("user_1", { plan: "pro", term: "quarter" })).ok).toBe(true);
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({ customerId: "cus_own" });
    payer.is = true;
    client.createPlanPaySession.mockClear();
    expect((await startCheckout("user_1", { plan: "pro", term: "quarter" })).ok).toBe(true);
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({ customerId: "cus_mum" });
  });

  it("gives a private package no free days", async () => {
    db.me = { id: "u1", role: "student" };
    expect((await startCheckout("user_1", { plan: "private-10" })).ok).toBe(true);
    expect(client.createPlanPaySession.mock.calls[0][0]).not.toHaveProperty("trialDays");
  });

  it("brings a tutor who is restarting back to their billing page when they leave Stripe", async () => {
    db.me = { id: "u1", role: "affiliate_tutor" };
    db.subs = [{ stripe_customer_id: "cus_9", status: "canceled" }];
    expect((await startCheckout("user_1", TUTOR)).ok).toBe(true);
    expect(sentTo().cancelUrl).toBe(`${APP}/tutor/billing`);
  });

  it("refuses a parent, and a student who holds a plan, before any payment", async () => {
    db.me = { id: "u1", role: "parent" };
    const parent = await startCheckout("user_1", TUTOR);
    expect(parent).toMatchObject({ ok: false, status: 403, redirect: "/tutors/welcome" });

    db.me = { id: "u2", role: "student" };
    getPlan.mockResolvedValue({ sources: [{ kind: "purchase", planId: "private-10" }] });
    const student = await startCheckout("user_2", TUTOR);
    expect(student).toMatchObject({ status: 403, error: expect.stringMatching(/student account/) });
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
  });

  it("is open to a student record with no plan, and to the testing switch's pick", async () => {
    db.me = { id: "u1", role: "student" };
    getPlan.mockResolvedValue({ sources: [{ kind: "tester", planId: "pro" }] });
    expect((await startCheckout("user_1", TUTOR)).ok).toBe(true);
  });

  it("sends a tutor who already has the plan to their billing page", async () => {
    db.me = { id: "u1", role: "affiliate_tutor" };
    db.subs = [{ stripe_customer_id: "cus_9", status: "past_due" }];
    expect(await startCheckout("user_1", TUTOR)).toMatchObject({
      ok: false,
      status: 409,
      redirect: "/tutor/billing",
    });
  });
});

describe("a student's plan", () => {
  it("is never charged to a parent's own account, or a tutor's: a page that says why opens instead", async () => {
    db.me = { id: "u1", role: "parent" };
    for (const plan of [PRO, { plan: "pro", term: "quarter" }, { plan: "pro", term: "year" }]) {
      expect(await startCheckout("user_1", plan)).toMatchObject({
        redirect: "/dashboard/parent?buy=pro",
      });
    }
    db.me = { id: "u1", role: "tutor" };
    const no = await startCheckout("user_1", PRO);
    expect(no).toMatchObject({ redirect: "/billing?said=staff-plan" });
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
  });

  describe("a private package bought by a parent", () => {
    const ANA = { id: "11111111-1111-4111-8111-111111111111", clerk_id: "user_ana" };
    const BEN = { id: "22222222-2222-4222-8222-222222222222", clerk_id: "user_ben" };
    beforeEach(() => {
      db.me = { id: "parent-uuid", role: "parent" };
    });

    it("lands on the one connected student's account, and the parent pays", async () => {
      db.links = [{ student: ANA }];
      expect(await startCheckout("user_parent", { plan: "private-10" })).toEqual({
        ok: true,
        url: "/checkout/pay?s=cs_test_own1234567",
      });
      expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
        userId: "user_ana",
        buyerId: "user_parent",
        spec: { planId: "private-10" },
      });
    });

    it("with two students, goes on the one the parent picked", async () => {
      db.links = [{ student: ANA }, { student: BEN }];
      await startCheckout("user_parent", { plan: "private-20", forStudent: BEN.id });
      expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
        userId: "user_ben",
        buyerId: "user_parent",
      });
    });

    it("with two students and no pick, asks which one first", async () => {
      db.links = [{ student: ANA }, { student: BEN }];
      expect(await startCheckout("user_parent", { plan: "private-10" })).toMatchObject({
        ok: false,
        redirect: "/dashboard/parent?page=account&buy=private-10",
      });
      expect(client.createPlanPaySession).not.toHaveBeenCalled();
    });

    it("never for a student who is not theirs", async () => {
      db.links = [{ student: ANA }];
      const stranger = "33333333-3333-4333-8333-333333333333";
      expect(
        await startCheckout("user_parent", { plan: "private-10", forStudent: stranger })
      ).toMatchObject({ ok: false, redirect: "/dashboard/parent?page=account&buy=private-10" });
      expect(client.createPlanPaySession).not.toHaveBeenCalled();
    });

    it("with no student connected, asks the parent to connect one; nothing lands on the parent", async () => {
      expect(await startCheckout("user_parent", { plan: "private-20" })).toMatchObject({
        ok: false,
        status: 409,
        redirect: "/dashboard/parent?buy=private-20",
      });
      expect(client.createPlanPaySession).not.toHaveBeenCalled();
      expect(client.createCheckoutSession).not.toHaveBeenCalled();
    });
  });

  it("a student's own package is theirs, with no buyer named", async () => {
    db.me = { id: "u1", role: "student" };
    await startCheckout("user_1", {
      plan: "private-10",
      forStudent: "11111111-1111-4111-8111-111111111111",
    });
    const call = client.createPlanPaySession.mock.calls[0][0];
    expect(call.userId).toBe("user_1");
    expect(call.buyerId).toBeUndefined();
  });

  it("Pro bought again goes to the plan screen, which says why", async () => {
    db.subs = [{ stripe_customer_id: "cus_9", status: "active", plan_id: "pro" }];
    expect(await startCheckout("user_1", { plan: "pro", term: "month" })).toMatchObject({
      ok: false,
      redirect: "/dashboard/student?page=account&folder=plan&said=own-pro",
    });
  });

  it("Pro is not sold to a student whose plan already has all of it", async () => {
    db.me = { id: "u1", role: "student" };
    for (const planId of ["cohort", "private-10", "private-20", "pro"]) {
      getPlan.mockResolvedValue({ planId, sources: [] });
      expect(await startCheckout("user_1", PRO)).toMatchObject({
        ok: false,
        status: 409,
        error: "Your plan already includes everything in Pro, so you don't need to buy it.",
        redirect: "/dashboard/student?page=account&folder=plan&said=has-pro",
      });
    }
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
    // a school's or a tutor's code gives less than Pro, and Private hours are still sold on top
    getPlan.mockResolvedValue({ planId: "school", sources: [] });
    expect((await startCheckout("user_1", PRO)).ok).toBe(true);
    getPlan.mockResolvedValue({ planId: "private-10", sources: [] });
    expect((await startCheckout("user_1", { plan: "private-10" })).ok).toBe(true);
  });

  it("is paid on our own payment page, not Stripe's", async () => {
    db.me = { id: "u1", role: "student" };
    for (const plan of [PRO, { plan: "pro", term: "quarter" }, { plan: "pro", term: "year" }]) {
      expect(await startCheckout("user_1", plan)).toEqual({
        ok: true,
        url: "/checkout/pay?s=cs_test_own1234567",
      });
    }
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
    // Stripe sends the buyer back to that same page after a step that left the site
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
      customerId: "cus_1",
      userId: "user_1",
      returnUrl: `${APP}/checkout/pay?s={CHECKOUT_SESSION_ID}`,
    });
  });

  it("pays a private package on our own page too, for a student or a brand-new account", async () => {
    for (const role of ["student", null]) {
      db.me = role ? { id: "u1", role } : null;
      for (const plan of ["private-10", "private-20"])
        expect(await startCheckout("user_1", { plan })).toEqual({
          ok: true,
          url: "/checkout/pay?s=cs_test_own1234567",
        });
    }
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
      spec: { planId: "private-10", term: "once" },
    });
  });

  it("names the page to go back to: the portal for a student, the package picker for a package, Pricing for everyone else", () => {
    expect(cancelPath("pro", "student")).toBe("/dashboard/student?page=account&folder=plan");
    expect(cancelPath("pro", null)).toBe("/pricing");
    expect(cancelPath("private-20", "student")).toBe("/private-tutoring/start?plan=private-20");
    expect(cancelPath("private-20", "parent")).toBe("/dashboard/parent?page=account");
  });
});

describe("an in-app Cohort seat (founder, 2026-12-08)", () => {
  const COHORT = "44444444-4444-4444-8444-444444444444";
  const klass = (over: Record<string, string | null> = {}) => ({
    cohort_id: COHORT,
    cohort: {
      status: "active",
      sat_date: "2027-06-05",
      ended_at: null,
      archived_at: null,
      ...over,
    },
  });
  const buy = () => startCheckout("user_1", { plan: "cohort", cohortId: COHORT });
  const ENDED =
    "This cohort has ended, so this seat can no longer be purchased. Book a call and we'll find your next one.";
  /** The student's Plan screen, saying why (it shows the sentence and a "Book a call" link). */
  const PLAN = "/dashboard/student?page=account&folder=plan&said=cohort-ended";
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    db.me = { id: "u1", role: "student" };
  });

  it("closes the seat payment another tab left open before it opens a new one", async () => {
    vi.setSystemTime(new Date("2027-02-01T12:00:00Z"));
    db.seat = klass();
    expect(await buy()).toMatchObject({ ok: true });
    expect(seats.closeOpenSeats).toHaveBeenCalledWith("cus_1", "user_1");
    expect(seats.closeOpenSeats.mock.invocationCallOrder[0]).toBeLessThan(
      client.createCheckoutSession.mock.invocationCallOrder[0]
    );
  });

  it("opens no second seat payment while the first is on its way", async () => {
    vi.setSystemTime(new Date("2027-02-01T12:00:00Z"));
    db.seat = klass();
    seats.closeOpenSeats.mockResolvedValueOnce(true);
    expect(await buy()).toMatchObject({
      ok: false,
      redirect: "/dashboard/student?page=account&folder=plan&said=seat-on-its-way",
    });
  });

  it("its installments start on its own first day, not another class's", async () => {
    const later = NEXT_PROGRAMS.at(-1)!;
    db.seat = klass({ sat_date: later.satDate });
    vi.setSystemTime(new Date("2027-01-10T12:00:00Z"));
    expect((await buy()).ok).toBe(true);
    expect(client.createCheckoutSession.mock.calls[0][0]).toMatchObject({
      programId: later.id,
    });
  });

  it("a class that does not run is never paid for: the Plan screen says so, with the next class", async () => {
    const withdrawn = allPrograms().find((p) => notRunning(p.id))!;
    db.seat = klass({ sat_date: withdrawn.satDate });
    vi.setSystemTime(new Date("2026-12-28T12:00:00Z"));
    expect(await buy()).toMatchObject({
      ok: false,
      status: 409,
      redirect: "/dashboard/student?page=account&folder=plan&said=cohort-not-running",
    });
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
  });

  it("25 hours before its SAT day: opened with Stripe's own 24 hours", async () => {
    db.seat = klass();
    vi.setSystemTime(new Date("2027-06-04T04:00:00Z")); // Jun 3, 23:00 Central
    expect((await buy()).ok).toBe(true);
    expect(client.createCheckoutSession.mock.calls[0][0]).not.toHaveProperty("expiresAt");
  });

  // billing test, 2026-12-17: the seat ends a running Pro plan, said before paying
  it("says above Stripe's Pay button that a running plan ends once the seat is paid", async () => {
    db.seat = klass();
    vi.setSystemTime(new Date("2027-06-01T17:00:00Z"));
    rules.ends = "Your Pro plan ends once this is paid.";
    expect((await buy()).ok).toBe(true);
    expect(client.createCheckoutSession.mock.calls[0][0]).toMatchObject({
      notice: "Your Pro plan ends once this is paid.",
    });
    expect(rules.asked).toEqual(["user_1", "cohort"]);
    rules.ends = null;
  });

  it("the night before: opened, and the page stops taking payment as the SAT day starts", async () => {
    db.seat = klass();
    vi.setSystemTime(new Date("2027-06-05T04:00:00Z")); // Jun 4, 23:00 Central
    expect((await buy()).ok).toBe(true);
    expect(client.createCheckoutSession.mock.calls[0][0]).toMatchObject({
      expiresAt: Date.parse("2027-06-05T05:00:00Z") / 1000,
    });
  });

  it('a seat that could not be read is an error, never "apply first" to a placed family', async () => {
    db.seat = null;
    db.seatError = { message: "connection reset" };
    await expect(buy()).rejects.toThrow("Cohort seat could not be read");
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
  });

  it("inside the last 30 minutes before the SAT day: not opened", async () => {
    db.seat = klass();
    vi.setSystemTime(new Date("2027-06-05T04:40:00Z")); // Jun 4, 23:40 Central
    expect(await buy()).toMatchObject({ ok: false, status: 409, error: ENDED, redirect: PLAN });
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
  });

  it("is refused from midnight Central on its SAT day, and after", async () => {
    db.seat = klass();
    for (const at of ["2027-06-05T05:30:00Z", "2027-07-01T12:00:00Z"]) {
      vi.setSystemTime(new Date(at));
      expect(await buy()).toMatchObject({ ok: false, status: 409, error: ENDED, redirect: PLAN });
    }
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
  });

  it("is refused once an admin has ended, archived or completed the class", async () => {
    vi.setSystemTime(new Date("2027-01-10T12:00:00Z"));
    const overs: Record<string, string>[] = [
      { ended_at: "2027-01-09T00:00:00Z" },
      { archived_at: "2027-01-09T00:00:00Z" },
      { status: "completed" },
    ];
    for (const over of overs) {
      db.seat = klass(over);
      expect(await buy()).toMatchObject({ ok: false, error: ENDED, redirect: PLAN });
    }
  });

  it("is not sold again to a student who already paid for one", async () => {
    db.seat = klass();
    vi.setSystemTime(new Date("2027-01-10T12:00:00Z"));
    rules.bought = new Set(["user_1"]);
    expect(await buy()).toMatchObject({
      ok: false,
      status: 409,
      error: "You already have a Cohort seat, so you don't need to buy another one.",
      redirect: "/dashboard/student?page=account&folder=plan&said=cohort-bought",
    });
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
    // placed in the class by the founder, not paid yet: the link works
    rules.bought = new Set();
    rules.cohort = new Set(["user_1"]);
    expect((await buy()).ok).toBe(true);
  });

  it("waits for a student's Private hours, and Reserve says so with the hours left", async () => {
    db.seat = klass();
    vi.setSystemTime(new Date("2027-01-10T12:00:00Z"));
    hours.toUse.mockResolvedValue({ total: 0.5, booked: 0 });
    for (const payment of ["full", "installments"])
      expect(
        await startCheckout("user_1", { plan: "cohort", cohortId: COHORT, payment })
      ).toMatchObject({
        status: 409,
        error: expect.stringContaining("half an hour"),
        redirect: "/reserve",
      });
    // hours that cannot be read sell nothing
    hours.toUse.mockRejectedValue(new Error("Synthetic"));
    await expect(buy()).rejects.toThrow("Synthetic");
    expect(client.createCheckoutSession).not.toHaveBeenCalled();
    hours.toUse.mockResolvedValue(null);
    expect((await buy()).ok).toBe(true);
  });

  it("still needs a place held after a call", async () => {
    expect(await buy()).toMatchObject({ ok: false, status: 403 });
  });
});

describe("the Stripe customer", () => {
  // billing test, 2026-12-17: receipts were billed to an email with no name
  it("is given the account's name, so the receipt is billed to a person", async () => {
    db.me = { id: "u1", role: "student", first_name: "Mari", last_name: " Lopez " };
    await startCheckout("user_1", PRO);
    expect(client.getOrCreateCustomer).toHaveBeenCalledWith(
      "user_1",
      "mari@example.com",
      expect.anything(),
      "Mari Lopez"
    );
  });

  it("is given no name when the account has none", async () => {
    db.me = { id: "u1", role: "student" };
    await startCheckout("user_1", PRO);
    expect(client.getOrCreateCustomer.mock.calls[0][3]).toBeNull();
  });
});

describe("a new tutor's two free weeks", () => {
  const given = () => client.createCheckoutSession.mock.calls[0][0].trialDays;

  it("are given to an account that never had the tutor plan, even one that held a student plan", async () => {
    await startCheckout("user_new", TUTOR);
    expect(given()).toBe(14);
    client.createCheckoutSession.mockClear();
    db.subs = [{ stripe_customer_id: null, status: "canceled", plan_id: "pro" }];
    await startCheckout("user_new", TUTOR);
    expect(given()).toBe(14);
  });

  it("are not given twice: a tutor who comes back pays from the first day", async () => {
    db.subs = [{ stripe_customer_id: null, status: "canceled", plan_id: "tutor-affiliate" }];
    await startCheckout("user_back", TUTOR);
    expect(client.createCheckoutSession).toHaveBeenCalledTimes(1);
    expect(given()).toBeUndefined();
  });
});
