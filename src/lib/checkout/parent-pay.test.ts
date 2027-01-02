import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRO_TRIAL } from "@/lib/marketing/offer";
import { payToken } from "./pay-link";

const OWEN = { id: "da000000-0000-4000-8000-0000000000a1", clerkId: "owen_clerk" };
const db = vi.hoisted(() => ({
  user: null as null | Record<string, unknown>,
  subs: [] as { status: string }[],
  subsError: null as null | { message: string },
  planId: "free",
  hidden: async (): Promise<Map<string, string>> => new Map(),
}));
const stripe = vi.hoisted(() => ({
  create: vi.fn(),
  retrieveSession: vi.fn(),
  listSessions: vi.fn(),
  retrieveCustomer: vi.fn(),
  portal: vi.fn(),
  confirm: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: db.planId }) }));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  createCheckoutSession: stripe.create,
  stripe: {
    checkout: { sessions: { retrieve: stripe.retrieveSession, list: stripe.listSessions } },
    customers: { retrieve: stripe.retrieveCustomer },
  },
}));
vi.mock("@/lib/billing-portal/stripe", () => ({
  customerPortalUrl: stripe.portal,
  isPlaceholderCustomer: (id: string) => id.startsWith("cus_dev"),
}));
vi.mock("@/lib/school/offers", () => ({ hiddenFromParents: () => db.hidden() }));
vi.mock("./plan-pay", () => ({ confirmPlanPaid: stripe.confirm }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: table === "users" ? db.user : null, error: null }),
        then: (done: (v: unknown) => unknown) => done({ data: db.subs, error: db.subsError }),
      };
      return query;
    },
  }),
}));

import { parentPaid, parentPayer, payStudent, payerPortalUrl, startParentPay } from "./parent-pay";

const SITE = "https://site.test";
let token = "";
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CRON_SECRET", "s3cret");
  token = payToken(OWEN.id, "s3cret")!;
  db.user = { id: OWEN.id, clerk_id: OWEN.clerkId, first_name: "Owen", role: "student" };
  db.subs = [];
  db.subsError = null;
  db.planId = "free";
  db.hidden = async () => new Map();
  stripe.create.mockResolvedValue({ url: "https://checkout.stripe.com/c/1" });
});

describe("a parent paying from the student's link", () => {
  it("opens Stripe with the plan on the student and the card on nobody else's customer", async () => {
    expect(await startParentPay(token, "quarter", SITE)).toEqual({
      ok: true,
      url: "https://checkout.stripe.com/c/1",
    });
    const sent = stripe.create.mock.calls[0][0];
    expect(sent).toMatchObject({
      userId: OWEN.clerkId,
      customerEmail: null,
      trialDays: PRO_TRIAL.days,
      successUrl: `${SITE}/join/pay/${token}?paid={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${SITE}/join/pay/${token}`,
    });
    expect(sent.customerId).toBeUndefined();
    expect(sent.spec).toMatchObject({ planId: "pro", term: "quarter" });
  });

  it("gives the free days only on the student's first plan", async () => {
    db.subs = [{ status: "canceled" }];
    expect((await payStudent(token))?.trialDays).toBe(0);
    await startParentPay(token, "month", SITE);
    expect(stripe.create.mock.calls[0][0].trialDays).toBe(0);
  });

  it("never sells a second plan to a student who has one", async () => {
    db.planId = "cohort";
    expect(await startParentPay(token, "month", SITE)).toEqual({ ok: false, reason: "has-plan" });
    // a payment that is late still holds the plan, though the plan reads Free
    db.planId = "free";
    db.subs = [{ status: "past_due" }];
    expect(await startParentPay(token, "month", SITE)).toEqual({ ok: false, reason: "has-plan" });
    expect(stripe.create).not.toHaveBeenCalled();
  });

  it("refuses a link that is not ours, and an account that is not a student's", async () => {
    const bad = await startParentPay(payToken(OWEN.id, "guess")!, "month", SITE);
    expect(bad).toEqual({ ok: false, reason: "gone" });
    db.user = { ...db.user, role: "parent" };
    expect(await payStudent(token)).toBeNull();
  });

  it("throws on a read that failed rather than offer a plan they may already have", async () => {
    db.subsError = { message: "down" };
    await expect(payStudent(token)).rejects.toBeTruthy();
  });

  it("puts the plan on the student the moment they come back", async () => {
    stripe.confirm.mockResolvedValue({ state: "paid" });
    const student = (await payStudent(token))!;
    await parentPaid(student, "cs_test_1");
    expect(stripe.confirm).toHaveBeenCalledWith(OWEN.clerkId, "cs_test_1");
  });
});

describe("the payer's card and cancelling, with no account", () => {
  const paid = { status: "complete", customer: "cus_mum", metadata: { userId: OWEN.clerkId } };

  it("opens for the finished checkout of this student", async () => {
    stripe.retrieveSession.mockResolvedValue(paid);
    stripe.portal.mockResolvedValue("https://billing.stripe.com/p/1");
    expect(await payerPortalUrl(token, "cs_test_1")).toBe("https://billing.stripe.com/p/1");
    expect(stripe.portal).toHaveBeenCalledWith("cus_mum", expect.any(String), { cancel: true });
  });

  it("stays shut for another student's checkout, or one not paid", async () => {
    stripe.retrieveSession.mockResolvedValue({ ...paid, metadata: { userId: "someone" } });
    expect(await payerPortalUrl(token, "cs_test_1")).toBeNull();
    stripe.retrieveSession.mockResolvedValue({ ...paid, status: "open" });
    expect(await payerPortalUrl(token, "cs_test_1")).toBeNull();
    expect(stripe.portal).not.toHaveBeenCalled();
  });
});

describe("who hears before the first payment", () => {
  const student = { ...OWEN, email: "owen@example.com" };
  const plan = { customerId: "cus_1", subscriptionId: "sub_1" };

  it("is the parent who pays, with the page they cancel on", async () => {
    stripe.retrieveCustomer.mockResolvedValue({ email: "mum@example.com", metadata: {} });
    stripe.listSessions.mockResolvedValue({ data: [{ id: "cs_test_1" }] });
    expect(await parentPayer(student, plan, SITE)).toEqual({
      email: "mum@example.com",
      manageUrl: `${SITE}/join/pay/${token}?paid=cs_test_1`,
    });
  });

  it("is the student when they pay for themselves", async () => {
    stripe.retrieveCustomer.mockResolvedValue({
      email: "owen@example.com",
      metadata: { userId: OWEN.clerkId },
    });
    expect(await parentPayer(student, plan, SITE)).toBeNull();
    expect(await parentPayer(student, { ...plan, customerId: "cus_dev_1" }, SITE)).toBeNull();
  });
});

it("sells nothing from a student's link while their school or tutor gives them Pro, or when that can't be read", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.planId = "practice";
  db.hidden = async () => new Map([[OWEN.id, "school"]]);
  expect(await payStudent(token)).toMatchObject({ giver: "school" });
  expect(await startParentPay(token, "month", SITE)).toEqual({ ok: false, reason: "has-plan" });
  db.hidden = async () => Promise.reject(new Error("down"));
  await expect(startParentPay(token, "month", SITE)).rejects.toThrow("could not be read");
  expect(stripe.create).not.toHaveBeenCalled();
  // whoever has paid still opens their card and cancels
  stripe.retrieveSession.mockResolvedValue({
    ...{ status: "complete", customer: "cus_1" },
    metadata: { userId: OWEN.clerkId },
  });
  stripe.portal.mockResolvedValue("https://billing.stripe.com/x");
  expect(await payerPortalUrl(token, "cs_1")).toBe("https://billing.stripe.com/x");
  // the school's time is over
  db.hidden = async () => new Map();
  expect(await startParentPay(token, "month", SITE)).toMatchObject({ ok: true });
});
