import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  me: null as null | { id: string; role: string },
  subs: [] as { stripe_customer_id: string | null; status: string }[],
  /** The parent's connected students (parent_student_links joined to users). */
  links: [] as { student: { id: string; clerk_id: string } }[],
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
  /** students whose SAT date on the profile has passed */
  pastSat: new Set<string>(),
}));

vi.mock("./client", () => client);
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => ({ primaryEmailAddress: { emailAddress: "mari@example.com" } }),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async (clerkId: string) => rules.cohort.has(clerkId),
  packageWouldCount: async (clerkId: string) => !rules.pastSat.has(clerkId),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        order: () => query,
        maybeSingle: async () => ({ data: table === "users" ? db.me : null, error: null }),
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

import { cancelPath, startCheckout } from "./start-checkout";

const APP = "http://localhost:3000";
const TUTOR = { plan: "tutor-affiliate", term: "month" };
const PRACTICE = { plan: "practice", term: "month" };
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
  getPlan.mockResolvedValue({ sources: [] });
  rules.cohort = new Set();
  rules.pastSat = new Set();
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

  it("HIGH 2: refuses a package that would not count, asking for the SAT date first", async () => {
    db.me = { id: "u1", role: "student" };
    rules.pastSat = new Set(["user_1"]);
    expect(await startCheckout("user_1", { plan: "private-10" })).toMatchObject({
      ok: false,
      redirect: "/dashboard/student?page=account&folder=plan&said=sat-date",
    });
    db.me = { id: "parent-uuid", role: "parent" };
    db.links = [{ student: BEN }];
    rules.pastSat = new Set(["user_ben"]);
    expect(await startCheckout("user_parent", { plan: "private-10" })).toMatchObject({
      ok: false,
      redirect: "/dashboard/parent?page=account&said=sat-date-parent",
    });
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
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
      successUrl: `${APP}/tutors/welcome`,
      cancelUrl: `${APP}/for-tutors`,
    });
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
    expect(await startCheckout("user_2", TUTOR)).toMatchObject({ ok: false, status: 403 });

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
  it("is never charged to a parent's own account: the parent portal opens instead", async () => {
    db.me = { id: "u1", role: "parent" };
    for (const plan of [PRACTICE, { plan: "pro", term: "quarter" }]) {
      expect(await startCheckout("user_1", plan)).toMatchObject({
        ok: false,
        status: 409,
        redirect: "/dashboard/parent",
      });
    }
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

  it("is paid on our own payment page, not Stripe's", async () => {
    db.me = { id: "u1", role: "student" };
    for (const plan of [PRACTICE, { plan: "pro", term: "quarter" }]) {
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
