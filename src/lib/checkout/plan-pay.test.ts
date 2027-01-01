import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  held: [] as Record<string, string>[],
  upserts: [] as Record<string, unknown>[],
}));
const client = vi.hoisted(() => ({
  stripe: {
    checkout: { sessions: { retrieve: vi.fn(), expire: vi.fn(async () => ({})) } },
    customers: { update: vi.fn(async () => ({})) },
    subscriptions: { update: vi.fn() },
  },
  createPlanPaySession: vi.fn(),
}));
const grants = vi.hoisted(() => ({ recordPurchaseGrant: vi.fn(async () => ({})) }));
/** Who is on the Cohort; which renewing plans a paid package ends (and the order it happens in). */
const rules = vi.hoisted(() => ({
  cohort: new Set<string>(),
  ended: [] as string[],
  /** what the page says before paying about a plan the package ends */
  ends: null as string | null,
  /** what it says of Pro bought beside a Cohort seat that has not opened yet */
  beside: null as string | null,
  order: [] as string[],
  endReplacedPlans: vi.fn(),
  alert: vi.fn(async () => {}),
  /** when each student's package sale ends */
  saleEnds: new Map<string, Date>(),
  /** when the purchase grant was first written (its starts_at); now when unset */
  grantedAt: null as string | null,
}));

/** What becomes of a plan in its free days once its card is checked (billing/one-trial.ts). */
const trials = vi.hoisted(() => ({ check: vi.fn(async (sub: unknown) => sub) }));
const twice = vi.hoisted(() => ({
  added: vi.fn(async (): Promise<{ hours: number; at: number }[]> => []),
}));
vi.mock("@/lib/billing/one-trial", async (original) => ({
  ...(await original<typeof import("@/lib/billing/one-trial")>()),
  oneTrialPerCard: trials.check,
}));
const one = vi.hoisted(() => ({ openCheckout: vi.fn(), closeOpenRenewals: vi.fn() }));

const family = vi.hoisted(() => ({ connected: true }));
vi.mock("@/lib/checkout/for-student", () => ({
  connectedStudents: async () =>
    family.connected
      ? ["kid_1", "user_kid", "user_1"].map((clerkId) => ({ id: clerkId, clerkId }))
      : [],
}));
vi.mock("@/lib/chat/extras", () => ({ tutorOf: async () => null }));
vi.mock("@/lib/checkout/hours-twice", () => ({ hoursJustAdded: twice.added }));
vi.mock("@/lib/billing/given-back", () => ({ moneyWentBack: async () => false }));
vi.mock("@/lib/integrations/stripe/client", () => client);
vi.mock("@/lib/checkout/one-checkout", () => one);
vi.mock("@/lib/plans", () => grants);
vi.mock("@/lib/checkout/deposit-line", () => ({
  proBesideSeatLine: async () => rules.beside,
  givenProLine: async () => null,
}));
vi.mock("@/lib/billing/stripe-events", () => ({ alertCheckoutSale: async () => {} }));
vi.mock("@/lib/billing/next-payment", () => ({ nextPayment: async () => "$89.10" }));
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: rules.alert }));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async (clerkId: string) => rules.cohort.has(clerkId),
  packageSaleEndsFor: async (clerkId: string) => rules.saleEnds.get(clerkId) ?? null,
  paidInTime: (ends: Date | null, at: Date) => !ends || at.getTime() < ends.getTime(),
  firstNameOf: async () => "Kim",
  endedLine: (names: string[], student: string | null = null) =>
    names.length
      ? `${student ? `${student}'s` : "Your"} ${names.join(" and ")} plan has ended.`
      : null,
  endReplacedPlans: rules.endReplacedPlans,
  endsOnPaymentLine: async () => rules.ends,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      upsert: async (row: Record<string, unknown>) => {
        db.upserts.push(row);
        return { error: null };
      },
      select: () => ({
        eq: () =>
          Object.assign(Promise.resolve({ data: db.held, error: null }), {
            maybeSingle: async () => ({ data: { id: "row_1" }, error: null }),
          }),
      }),
    }),
  }),
}));

import { confirmPlanPaid, planPayment, stillPayable } from "./plan-pay";

const ID = "cs_test_one1234567";
const APP = "https://karmanprep.com";
/** A checkout Stripe holds for user_1's Pro plan. */
const session = (over: Record<string, unknown> = {}) => ({
  id: ID,
  mode: "subscription",
  status: "open",
  client_secret: "secret_one",
  customer: { id: "cus_1", email: "pat@example.com", phone: null },
  metadata: { userId: "user_1", planId: "pro", term: "month" },
  subscription: null,
  ...over,
});
const paid = () =>
  session({
    status: "complete",
    payment_status: "paid",
    customer_details: { phone: "+15125550142" },
    subscription: {
      id: "sub_1",
      customer: "cus_1",
      status: "active",
      metadata: { userId: "user_1", planId: "pro", term: "month" },
      items: { data: [{ current_period_end: 1_800_000_000, price: { metadata: {} } }] },
    },
  });

beforeEach(() => {
  vi.clearAllMocks();
  db.held = [];
  db.upserts = [];
  client.stripe.checkout.sessions.retrieve.mockResolvedValue(session());
  client.createPlanPaySession.mockResolvedValue({ client_secret: "secret_tap" });
  one.openCheckout.mockResolvedValue(null);
  one.closeOpenRenewals.mockResolvedValue(undefined);
  rules.cohort = new Set();
  rules.saleEnds = new Map();
  vi.useRealTimers();
  rules.alert.mockResolvedValue(undefined);
  rules.ended = [];
  rules.order = [];
  rules.grantedAt = null;
  grants.recordPurchaseGrant.mockImplementation(async () => {
    rules.order.push("grant");
    return { grant: { startsAt: rules.grantedAt ?? new Date().toISOString() }, status: "created" };
  });
  rules.endReplacedPlans.mockImplementation(async () => {
    rules.order.push("cancel");
    return rules.ended;
  });
});

describe("Pro for 12 months", () => {
  const year = () => {
    const s = paid();
    s.metadata = { userId: "user_1", planId: "pro", term: "year" };
    (s.subscription as unknown as { metadata: unknown }).metadata = s.metadata;
    return s;
  };
  it("is set to end with its 12 months the moment it is paid, and a refusal keeps the plan", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(year());
    client.stripe.subscriptions.update.mockRejectedValueOnce(new Error("Synthetic outage"));
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    expect(await confirmPlanPaid("user_1", ID)).toMatchObject({ state: "paid" });
    expect(client.stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      cancel_at_period_end: true,
    });
    expect(db.upserts).toHaveLength(1);
  });
});

describe("the plan payment page", () => {
  it("opens the buyer's own checkout, with a second one for the one-tap buttons", async () => {
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      state: "open",
      clientSecret: "secret_one",
      tapSecret: "secret_tap",
      email: "pat@example.com",
      phone: "",
      spec: { planId: "pro", term: "month" },
    });
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
      customerId: "cus_1",
      userId: "user_1",
      tap: true,
      returnUrl: `${APP}/checkout/pay?s={CHECKOUT_SESSION_ID}`,
    });
  });

  // billing test, 2026-12-17: as on the Cohort's checkout, a package says before paying that it
  // ends the student's running Pro plan
  it("says before paying that a running plan ends once this is paid", async () => {
    rules.ends = "Your Pro plan ends once this is paid.";
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      state: "open",
      ends: "Your Pro plan ends once this is paid.",
    });
    rules.ends = null;
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "open", ends: null });
  });

  it("says before paying for Pro that it ends when a waiting Cohort seat opens", async () => {
    rules.beside = "This plan ends that day.";
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ ends: rules.beside });
    rules.beside = null;
  });

  it("the one-tap checkout sends the buyer's Stripe receipt, as the card checkout does", async () => {
    await planPayment("user_1", ID, APP);
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
      receiptEmail: "pat@example.com",
    });
    // a customer with no email: no receipt address, and the checkout still opens
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      session({ customer: { id: "cus_1", email: null, phone: null } })
    );
    vi.mocked(client.createPlanPaySession).mockClear();
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "open" });
    expect(client.createPlanPaySession.mock.calls[0][0]).not.toHaveProperty("receiptEmail");
  });

  it("says so when Stripe does not answer, so a buyer who just paid is never sent to buy again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { retrieve } = client.stripe.checkout.sessions;
    retrieve.mockRejectedValueOnce(new Error("made-up outage"));
    expect(await planPayment("user_1", ID, APP)).toEqual({ state: "trouble" });
    retrieve.mockRejectedValueOnce(Object.assign(new Error("none"), { code: "resource_missing" }));
    expect(await planPayment("user_1", ID, APP)).toBeNull();
  });

  it("is closed to anyone else, to a made-up id and to the tutor plan", async () => {
    expect(await planPayment("user_2", ID, APP)).toBeNull();
    expect(await planPayment("user_1", "not-a-checkout", APP)).toBeNull();
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      session({ metadata: { userId: "user_1", planId: "tutor-affiliate", term: "month" } })
    );
    expect(await planPayment("user_1", ID, APP)).toBeNull();
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
  });

  it("says paid, and takes no second payment, once the account holds the plan", async () => {
    const mine = { plan_id: "pro", status: "active", billing_term: "month" };
    db.held = [{ ...mine, stripe_customer_id: "cus_1" }];
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "paid" });
    // bought by a parent, or for another length: nothing was paid here, and the page says so
    for (const other of [{ stripe_customer_id: "cus_mom" }, { billing_term: "year" }]) {
      db.held = [{ ...mine, stripe_customer_id: "cus_1", ...other }];
      expect(await planPayment("user_1", ID, APP)).toMatchObject({
        state: "refused",
        said: "second-pro",
      });
    }
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
  });

  it("records the plan when it is opened for a checkout that is already paid", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paid());
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "paid" });
    expect(db.upserts).toHaveLength(1);
  });

  it("starts again when the checkout ran out unpaid", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(session({ status: "expired" }));
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "gone" });
  });
});

describe("the same plan open in two tabs (reliability B3)", () => {
  it("both tabs share the one-tap checkout too", async () => {
    one.openCheckout.mockResolvedValue({ client_secret: "secret_first_tap" });
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ tapSecret: "secret_first_tap" });
    expect(one.openCheckout.mock.calls[0][0]).toMatchObject({ customerId: "cus_1", tap: true });
    expect(client.createPlanPaySession).not.toHaveBeenCalled();
  });

  it("paid in one, whatever is open in the other is closed", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paid());
    await confirmPlanPaid("user_1", ID);
    expect(one.closeOpenRenewals).toHaveBeenCalledWith("cus_1", "user_1");
  });
});

describe("the moment a plan is paid", () => {
  it("gives the account the plan without waiting for Stripe's message", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paid());
    expect(await confirmPlanPaid("user_1", ID)).toEqual({
      state: "paid",
      phone: "+15125550142",
      ended: null,
    });
    expect(db.upserts[0]).toMatchObject({
      user_id: "user_1",
      plan_id: "pro",
      billing_term: "month",
      status: "active",
      stripe_subscription_id: "sub_1",
    });
    // the mobile number given on the page is kept where the founder reads it
    expect(client.stripe.customers.update).toHaveBeenCalledWith("cus_1", { phone: "+15125550142" });
  });

  it("says a bank payment is on its way, with the plan already on", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue({
      ...paid(),
      payment_status: "unpaid",
    });
    expect(await confirmPlanPaid("user_1", ID)).toMatchObject({ state: "clearing" });
    expect(db.upserts).toHaveLength(1);
  });

  it("gives nothing for a checkout that is unpaid, or somebody else's", async () => {
    expect(await confirmPlanPaid("user_1", ID)).toBe(false);
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paid());
    expect(await confirmPlanPaid("user_2", ID)).toBe(false);
    expect(db.upserts).toHaveLength(0);
  });
});

/** A checkout Stripe holds for user_1's Private 20, bought without a call. */
const pack = (over: Record<string, unknown> = {}) =>
  session({
    mode: "payment",
    metadata: { userId: "user_1", planId: "private-20", term: "once" },
    ...over,
  });

describe("a private package bought without a call", () => {
  it("opens on the same page, with no question of a plan already held", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    db.held = [{ plan_id: "private-20", status: "active" }];
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      state: "open",
      spec: { planId: "private-20", term: "once" },
    });
  });

  it("gives the account the package and keeps the number the tutor calls", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      pack({
        status: "complete",
        payment_status: "paid",
        customer_details: { phone: "+15125550142" },
      })
    );
    expect(await confirmPlanPaid("user_1", ID)).toEqual({
      state: "paid",
      phone: "+15125550142",
      ended: null,
    });
    expect(grants.recordPurchaseGrant).toHaveBeenCalledWith({
      userId: "user_1",
      planId: "private-20",
      checkoutSessionId: ID,
    });
    expect(client.stripe.customers.update).toHaveBeenCalledWith("cus_1", { phone: "+15125550142" });
    expect(db.upserts).toHaveLength(0);
  });

  it("waits for a bank payment to arrive before giving the package", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      pack({ status: "complete", payment_status: "unpaid" })
    );
    expect(await confirmPlanPaid("user_1", ID)).toMatchObject({ state: "clearing" });
    expect(grants.recordPurchaseGrant).not.toHaveBeenCalled();
  });

  it("is closed to a cohort seat and to somebody else's package", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      pack({ metadata: { userId: "user_1", planId: "cohort" } })
    );
    expect(await planPayment("user_1", ID, APP)).toBeNull();
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    expect(await planPayment("user_2", ID, APP)).toBeNull();
  });
});

describe("Private hours end a Pro plan (founder, 2026-12-02)", () => {
  const paidPack = () =>
    pack({ status: "complete", payment_status: "paid", customer_details: { phone: null } });

  it("ends the plan only after the hours are recorded, and says so on the paid screen", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paidPack());
    rules.ended = ["Pro"];
    expect(await confirmPlanPaid("user_1", ID)).toMatchObject({
      state: "paid",
      ended: "Your Pro plan has ended.",
    });
    expect(rules.order).toEqual(["grant", "cancel"]);
    expect(rules.endReplacedPlans).toHaveBeenCalledWith(
      "user_1",
      expect.objectContaining({ id: ID, planId: "private-20" })
    );
  });

  it("never ends a plan for a checkout that is not paid yet", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      pack({ status: "complete", payment_status: "unpaid" })
    );
    await confirmPlanPaid("user_1", ID);
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    await planPayment("user_1", ID, APP);
    expect(rules.endReplacedPlans).not.toHaveBeenCalled();
  });

  it("still says paid, with the hours on, when Stripe refuses the cancel (the webhook retries)", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paidPack());
    rules.endReplacedPlans.mockRejectedValue(new Error("stripe down"));
    expect(await confirmPlanPaid("user_1", ID)).toMatchObject({ state: "paid", ended: null });
    expect(grants.recordPurchaseGrant).toHaveBeenCalled();
  });

  it("says it to a parent with the student's name", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      pack({
        status: "complete",
        payment_status: "paid",
        customer_details: { phone: null },
        metadata: { userId: "user_kid", planId: "private-10", term: "once", buyerId: "user_mom" },
      })
    );
    rules.ended = ["Pro"];
    expect(await confirmPlanPaid("user_mom", ID)).toMatchObject({
      ended: "Kim's Pro plan has ended.",
    });
  });

  it("does not open for a package whose SAT date has passed, and says why", async () => {
    rules.saleEnds = new Map([["user_1", new Date("2026-12-05T06:00:00Z")]]);
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      state: "closed",
      said: "sat-date",
      back: "/dashboard/student?page=account&folder=plan",
    });
  });

  it("MEDIUM 3: gives a Cohort seat no hours: the page does not open, and a paid one says no hours and a refund", async () => {
    rules.cohort = new Set(["user_1"]);
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      state: "closed",
      said: "cohort-hours",
    });
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paidPack());
    expect(await confirmPlanPaid("user_1", ID)).toEqual({
      state: "refused",
      said: "cohort-refund",
    });
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      state: "refused",
      said: "cohort-refund",
    });
    expect(grants.recordPurchaseGrant).not.toHaveBeenCalled();
    expect(rules.endReplacedPlans).not.toHaveBeenCalled();
    expect(rules.alert).toHaveBeenCalledWith(
      `cohort-package:${ID}`,
      "cohort-package",
      expect.objectContaining({ subject: expect.stringContaining("refund") })
    );
  });
});

describe("a package paid after its sale ended (founder, 2026-12-08: never refunded)", () => {
  const paidPack = () =>
    pack({
      status: "complete",
      payment_status: "paid",
      payment_intent: "pi_late",
      customer_details: { phone: null },
    });

  it("is kept like any package, and the page shows a plain receipt in place of the welcome", async () => {
    rules.saleEnds.set("user_1", new Date("2026-12-05T06:00:00Z")); // past at the real now
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paidPack());
    expect(await confirmPlanPaid("user_1", ID)).toMatchObject({ state: "paid", late: true });
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "paid", late: true });
    // recorded and never refused: no refusal, no refund alert; the plan step runs as for any
    // package (it keeps Pro then: package-rules.test.ts)
    expect(grants.recordPurchaseGrant).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user_1", checkoutSessionId: ID })
    );
    expect(rules.endReplacedPlans).toHaveBeenCalled();
    expect(rules.alert).not.toHaveBeenCalled();
  });

  it("a parent who paid sees the same receipt", async () => {
    rules.saleEnds.set("user_1", new Date("2026-12-05T06:00:00Z"));
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      pack({
        status: "complete",
        payment_status: "paid",
        customer_details: { phone: null },
        metadata: { ...pack().metadata, buyerId: "parent_1" },
      })
    );
    expect(await confirmPlanPaid("parent_1", ID)).toMatchObject({ late: true });
  });

  it("a package paid in time is not late", async () => {
    rules.saleEnds.set("user_1", new Date("2099-01-01T06:00:00Z"));
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paidPack());
    const done = await confirmPlanPaid("user_1", ID);
    expect(done).toMatchObject({ state: "paid" });
    expect(done && "late" in done).toBe(false);
  });

  it("LOW 6: judged by when it was paid: a receipt paid Mar 1 for the Mar 6 SAT, reopened Mar 10, is not late", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-10T15:00:00Z"));
    rules.saleEnds.set("user_1", new Date("2027-03-06T06:00:00Z"));
    rules.grantedAt = "2027-03-01T15:00:00.000Z"; // the grant written when it was paid
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(paidPack());
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "paid", late: false });
    // paid (first recorded) after the SAT day began: late, whenever the page is opened
    rules.grantedAt = "2027-03-06T08:00:00.000Z";
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "paid", late: true });
  });

  it("the one-tap checkout stops taking payment with the card one", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const cutoff = Date.parse("2027-03-06T06:00:00Z");
    vi.setSystemTime(new Date(cutoff - 10 * 3_600_000));
    rules.saleEnds = new Map([["user_1", new Date(cutoff)]]);
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "open" });
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
      tap: true,
      expiresAt: cutoff / 1000,
    });
    // inside the last 30 minutes the page does not open at all; the date has not passed, so the
    // buyer goes back with no line
    vi.setSystemTime(new Date(cutoff - 20 * 60_000));
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "closed", said: null });
  });
});

describe("a private package a parent pays for a student", () => {
  /** user_kid gets the hours; user_mom pays. */
  const forKid = (over: Record<string, unknown> = {}) =>
    pack({
      metadata: { userId: "user_kid", planId: "private-10", term: "once", buyerId: "user_mom" },
      ...over,
    });

  it("is the parent's to pay, never the student's", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(forKid());
    expect(await planPayment("user_mom", ID, APP)).toMatchObject({ state: "open" });
    expect(await planPayment("user_kid", ID, APP)).toBeNull();
    expect(await planPayment("user_2", ID, APP)).toBeNull();
  });

  it("keeps the student and the parent on the one-tap checkout too", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(forKid());
    await planPayment("user_mom", ID, APP);
    expect(client.createPlanPaySession.mock.calls[0][0]).toMatchObject({
      userId: "user_kid",
      buyerId: "user_mom",
      tap: true,
    });
  });

  it("puts the hours on the student's account once paid", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      forKid({ status: "complete", payment_status: "paid" })
    );
    expect(await confirmPlanPaid("user_mom", ID)).toMatchObject({ state: "paid" });
    expect(grants.recordPurchaseGrant).toHaveBeenCalledWith({
      userId: "user_kid",
      planId: "private-10",
      checkoutSessionId: ID,
    });
  });
});

describe("a bank payment that failed", () => {
  it("opens a new payment instead of saying the bank is still sending it", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      pack({
        status: "complete",
        payment_status: "unpaid",
        payment_intent: { id: "pi_1", status: "requires_payment_method" },
      })
    );
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "failed" });
    expect(grants.recordPurchaseGrant).not.toHaveBeenCalled();
  });

  it("still says the bank is sending a payment that is on its way", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      pack({
        status: "complete",
        payment_status: "unpaid",
        payment_intent: { id: "pi_1", status: "processing" },
      })
    );
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "clearing" });
  });

  it("opens a new payment when the plan the bank payment opened was ended", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue({
      ...paid(),
      payment_status: "unpaid",
      subscription: { ...(paid().subscription as unknown as object), status: "canceled" },
    });
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "failed" });
  });
});

describe("one free trial per card (founder, 2026-12-28)", () => {
  const begun = () => {
    const s = paid();
    s.metadata = { ...s.metadata, trial: "3" } as typeof s.metadata;
    return {
      ...s,
      payment_status: "no_payment_required",
      subscription: { ...(s.subscription as unknown as object), status: "trialing" },
    };
  };
  const after = (over: Record<string, unknown>) =>
    trials.check.mockImplementationOnce(async (sub) => ({
      ...(sub as object),
      metadata: { userId: "user_1", planId: "pro", term: "month", trial_ended: "card-had-one" },
      ...over,
    }));
  beforeEach(() => client.stripe.checkout.sessions.retrieve.mockResolvedValue(begun()));

  it("a card's first trial begins, and nothing is said to be charged", async () => {
    expect(await confirmPlanPaid("user_1", ID)).toMatchObject({ state: "paid", trial: "running" });
    expect(db.upserts[0]).toMatchObject({ status: "trialing" });
  });

  it("opened again in the free days, the page still says the first payment and its day", async () => {
    const at = (over: object) =>
      client.stripe.checkout.sessions.retrieve.mockResolvedValue({
        ...begun(),
        subscription: { ...(begun().subscription as object), trial_end: 1799000000, ...over },
      });
    at({});
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      first: { first: "$89.10", at: 1799000000000, seat: false },
    });
    // canceled meanwhile: no payment is named
    at({ cancel_at_period_end: true });
    expect(await planPayment("user_1", ID, APP)).not.toHaveProperty("first");
  });

  it("a card that had one: the plan is written as paid, and the page says why", async () => {
    after({ status: "active", latest_invoice: { status: "paid" } });
    expect(await confirmPlanPaid("user_1", ID)).toMatchObject({ state: "paid", trial: "charged" });
    expect(db.upserts[0]).toMatchObject({ status: "active" });
    // the same when the page is opened after a way that left the site
    after({ status: "active", latest_invoice: { status: "paid" } });
    expect(await planPayment("user_1", ID, APP)).toMatchObject({ state: "paid", trial: "charged" });
  });

  it("from a bank, the payment is on its way", async () => {
    after({ status: "active", latest_invoice: { status: "open" } });
    expect(await confirmPlanPaid("user_1", ID)).toMatchObject({
      state: "clearing",
      trial: "charged",
    });
  });

  it("the first payment refused: written as such, so Pro is not on, and the page says so", async () => {
    after({ status: "past_due" });
    expect(await confirmPlanPaid("user_1", ID)).toEqual({ state: "refused", said: "trial-unpaid" });
    expect(db.upserts[0]).toMatchObject({ status: "past_due" });
    after({ status: "past_due" });
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      state: "refused",
      said: "trial-unpaid",
    });
  });
});

describe("two people buying hours for one student", () => {
  const pack = () =>
    session({
      mode: "payment",
      metadata: { userId: "kid_1", buyerId: "user_1", planId: "private-10" },
    });
  it("says so before paying, and names the student the hours are for", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    twice.added.mockResolvedValueOnce([{ hours: 10, at: Date.now() }]);
    const pay = await planPayment("user_1", ID, APP);
    expect(pay).toMatchObject({ state: "open", purchases: 1, hours: { student: "Kim" } });
    expect(pay && "added" in pay && pay.added).toContain("10 hours were just added for Kim");
  });
  it("a page made before the other paid loads again instead of charging", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    expect(await stillPayable("user_1", ID, 0, null)).toBe(true);
    twice.added.mockResolvedValue([{ hours: 10, at: Date.now() }]);
    expect(await stillPayable("user_1", ID, 0, null)).toBe(false);
    expect(await stillPayable("user_1", ID, 1, null)).toBe(true);
    twice.added.mockRejectedValueOnce(new Error("made up"));
    await expect(stillPayable("user_1", ID, 1, null)).rejects.toThrow();
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      session({ status: "expired", metadata: pack().metadata, mode: "payment" })
    );
    expect(await stillPayable("user_1", ID, 1, null)).toBe(false);
    twice.added.mockResolvedValue([]);
  });
  it("paying one way closes the page's other way first, and never beside one already paid", async () => {
    const TAP = "cs_test_tap1234567";
    const statuses: Record<string, string> = { [ID]: "open", [TAP]: "open" };
    const { retrieve, expire } = client.stripe.checkout.sessions;
    retrieve.mockImplementation(async (id: string) =>
      session({ id, status: statuses[id], mode: "payment", metadata: pack().metadata })
    );
    expire.mockImplementation((async (id: string) => {
      if (statuses[id] !== "open") throw new Error("made up");
      statuses[id] = "expired";
    }) as never);
    // the card here, a one-tap button on the other device: whichever is asked first closes the other
    expect(await stillPayable("user_1", ID, 0, null, TAP)).toBe(true);
    expect(await stillPayable("user_1", TAP, 0, null, ID)).toBe(false);
    expect(statuses).toEqual({ [ID]: "open", [TAP]: "expired" });
    // the other one went through a moment before
    statuses[TAP] = "complete";
    expect(await stillPayable("user_1", ID, 0, null, TAP)).toBe(false);
    retrieve.mockReset();
  });
  it("so does one left open while the parent disconnected, and it opens no more", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      session({
        status: "open",
        mode: "payment",
        metadata: { userId: "kid_1", buyerId: "user_1", planId: "private-10" },
      })
    );
    expect(await stillPayable("user_1", ID, 0, null)).toBe(true);
    family.connected = false;
    expect(await stillPayable("user_1", ID, 0, null)).toBe(false);
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      state: "closed",
      said: "not-connected",
    });
    family.connected = true;
  });
  it("so does one that never said this payment ends a Pro plan bought meanwhile", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    rules.ends = "Kim's Pro plan ends once this is paid.";
    expect(await stillPayable("user_1", ID, 0, null)).toBe(false);
    expect(await stillPayable("user_1", ID, 0, rules.ends)).toBe(true);
    rules.ends = null;
  });
});
