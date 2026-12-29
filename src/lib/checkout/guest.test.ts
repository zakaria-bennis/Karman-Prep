import { beforeEach, describe, expect, it, vi } from "vitest";

const stripe = vi.hoisted(() => ({
  checkout: { sessions: { retrieve: vi.fn(), update: vi.fn() } },
  subscriptions: { update: vi.fn() },
  customers: { update: vi.fn() },
  disputes: { list: async () => ({ data: [{ status: "needs_response" }] }) },
  paymentIntents: { retrieve: vi.fn() },
}));
const upsert = vi.hoisted(() => vi.fn());
const usersWithEmail = vi.hoisted(() => ({ rows: [] as { id: string }[] }));
const recordPurchaseGrant = vi.hoisted(() => vi.fn());
const rules = vi.hoisted(() => ({
  cohort: new Set<string>(),
  endReplacedPlans: vi.fn(async () => [] as string[]),
  endClaimedPlan: vi.fn(async () => [] as string[]),
  alert: vi.fn(async () => {}),
  overPrivate: vi.fn(async () => {}),
}));
vi.mock("@/lib/checkout/package-rules", () => ({
  alertCohortOverPrivate: rules.overPrivate,
  holdsCohort: async (clerkId: string) => rules.cohort.has(clerkId),
  endReplacedPlans: rules.endReplacedPlans,
  replacesRenewing: (planId: string) => ["cohort", "private-10", "private-20"].includes(planId),
  endClaimedPlan: rules.endClaimedPlan,
}));
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: rules.alert }));

vi.mock("@/lib/integrations/stripe/client", () => ({ stripe }));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "hello@karmanprep.com",
  resend: { emails: { send: vi.fn() } },
}));
vi.mock("@/lib/plans", () => ({ recordPurchaseGrant }));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) =>
      table === "subscriptions"
        ? { upsert }
        : {
            select: () => ({
              ilike: () => ({ limit: async () => ({ data: usersWithEmail.rows }) }),
            }),
          },
  }),
}));

import { claimGuestPurchase, guestPurchase } from "./guest";

const ID = "cs_test_a1B2c3D4e5F6g7H8";
const paid = (over: Record<string, unknown> = {}) => ({
  id: ID,
  status: "complete",
  payment_status: "paid",
  customer: "cus_1",
  customer_details: { email: "Mari@Example.com" },
  metadata: { guest: "1", planId: "pro", term: "month" },
  subscription: {
    id: "sub_1",
    status: "active",
    items: { data: [{ current_period_end: 1800000000 }] },
  },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  usersWithEmail.rows = [];
  rules.cohort = new Set();
  upsert.mockResolvedValue({ error: null });
});

describe("finishing a purchase paid before having an account", () => {
  it("knows a paid purchase from a link that is not one", async () => {
    stripe.checkout.sessions.retrieve.mockResolvedValue(paid());
    expect(await guestPurchase(ID)).toEqual({
      state: "open",
      email: "mari@example.com",
      hasAccount: false,
    });
    usersWithEmail.rows = [{ id: "u1" }];
    expect(await guestPurchase(ID)).toMatchObject({ state: "open", hasAccount: true });

    for (const not of [
      paid({ payment_status: "unpaid" }),
      paid({ status: "open" }),
      paid({ metadata: { userId: "user_1", planId: "pro", term: "month" } }), // a signed-in checkout
    ]) {
      stripe.checkout.sessions.retrieve.mockResolvedValue(not);
      expect(await guestPurchase(ID)).toEqual({ state: "missing" });
    }
    expect(await guestPurchase("not-a-session")).toEqual({ state: "missing" });
    expect(stripe.checkout.sessions.retrieve).not.toHaveBeenCalledWith("not-a-session", {
      expand: ["subscription"],
    });
  });

  it("gives a renewing plan to the account that claims it, once", async () => {
    stripe.checkout.sessions.retrieve.mockResolvedValue(paid());
    expect(await claimGuestPurchase(ID, "user_1")).toBe("ok");
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user_1",
        stripe_subscription_id: "sub_1",
        plan_id: "pro",
        billing_term: "month",
        status: "active",
      }),
      { onConflict: "stripe_subscription_id" }
    );
    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
      metadata: { userId: "user_1", planId: "pro", term: "month" },
    });
    // a student who already holds Private: the claimed Pro meets the same rule
    expect(rules.endClaimedPlan).toHaveBeenCalledWith("user_1", {
      stripe_subscription_id: "sub_1",
      plan_id: "pro",
    });
    expect(stripe.customers.update).toHaveBeenCalledWith("cus_1", {
      metadata: { userId: "user_1" },
    });
    expect(stripe.checkout.sessions.update).toHaveBeenCalledWith(ID, {
      metadata: { guest: "1", planId: "pro", term: "month", claimedBy: "user_1" },
    });

    // the same account again is fine; another account is refused and nothing is written
    const claimed = paid({
      metadata: { guest: "1", planId: "pro", term: "month", claimedBy: "user_1" },
    });
    stripe.checkout.sessions.retrieve.mockResolvedValue(claimed);
    expect(await claimGuestPurchase(ID, "user_1")).toBe("ok");
    vi.clearAllMocks();
    stripe.checkout.sessions.retrieve.mockResolvedValue(claimed);
    expect(await claimGuestPurchase(ID, "user_2")).toBe("taken");
    expect(upsert).not.toHaveBeenCalled();
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("grants a one-payment plan only while its payment stands", async () => {
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      paid({
        metadata: { guest: "1", planId: "cohort", term: "once" },
        subscription: null,
        payment_intent: "pi_1",
      })
    );
    for (const charge of [
      { refunded: true, disputed: false },
      { refunded: false, disputed: true },
    ]) {
      stripe.paymentIntents.retrieve.mockResolvedValueOnce({ latest_charge: charge });
      expect(await claimGuestPurchase(ID, "user_1")).toBe("missing");
    }
    expect(recordPurchaseGrant).not.toHaveBeenCalled();
    expect(stripe.checkout.sessions.update).not.toHaveBeenCalled();
    // a partial refund keeps the purchase
    stripe.paymentIntents.retrieve.mockResolvedValueOnce({
      latest_charge: { refunded: false, disputed: false, amount_refunded: 100 },
    });
    expect(await claimGuestPurchase(ID, "user_1")).toBe("ok");
    expect(recordPurchaseGrant).toHaveBeenCalledTimes(1);
  });

  it("grants a one-payment plan by its checkout", async () => {
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      paid({ metadata: { guest: "1", planId: "private-10", term: "once" }, subscription: null })
    );
    expect(await claimGuestPurchase(ID, "user_1")).toBe("ok");
    expect(recordPurchaseGrant).toHaveBeenCalledWith({
      userId: "user_1",
      planId: "private-10",
      checkoutSessionId: ID,
    });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("365 MEDIUM 2c: a Cohort claimed here tells the founder about Private hours, and never blocks", async () => {
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      paid({ metadata: { guest: "1", planId: "cohort", term: "once" }, subscription: null })
    );
    rules.overPrivate.mockRejectedValueOnce(new Error("Synthetic read failure"));
    expect(await claimGuestPurchase(ID, "user_1")).toBe("ok");
    expect(rules.overPrivate).toHaveBeenCalledWith("user_1", ID);
  });

  it("ends the claiming student's Pro plan after granting a package", async () => {
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      paid({ metadata: { guest: "1", planId: "private-20", term: "once" }, subscription: null })
    );
    expect(await claimGuestPurchase(ID, "user_1")).toBe("ok");
    expect(rules.endReplacedPlans).toHaveBeenCalledWith(
      "user_1",
      expect.objectContaining({ id: ID, planId: "private-20" })
    );
  });

  it("MEDIUM 4: gives a Cohort account no hours from a guest package, and flags it to refund", async () => {
    rules.cohort = new Set(["user_1"]);
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      paid({ metadata: { guest: "1", planId: "private-10", term: "once" }, subscription: null })
    );
    expect(await claimGuestPurchase(ID, "user_1")).toBe("cohort");
    expect(recordPurchaseGrant).not.toHaveBeenCalled();
    expect(rules.endReplacedPlans).not.toHaveBeenCalled();
    expect(rules.alert).toHaveBeenCalledWith(
      `cohort-package:${ID}`,
      "cohort-package",
      expect.anything()
    );
    // already refunded: the founder hears that, and is not told to refund it
    rules.alert.mockClear();
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      paid({
        metadata: { guest: "1", planId: "private-10", term: "once" },
        subscription: null,
        payment_intent: "pi_1",
      })
    );
    stripe.paymentIntents.retrieve.mockResolvedValueOnce({
      latest_charge: { refunded: true, disputed: false },
    });
    expect(await claimGuestPurchase(ID, "user_1")).toBe("missing");
    expect(rules.alert).toHaveBeenCalledExactlyOnceWith(
      `given-back:${ID}`,
      "given-back",
      expect.anything()
    );
  });

  it("MEDIUM B: still says cohort when the alert email fails (its record waits on Today)", async () => {
    rules.cohort = new Set(["user_1"]);
    rules.alert.mockRejectedValueOnce(new Error("Synthetic send failure"));
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      paid({ metadata: { guest: "1", planId: "private-10", term: "once" }, subscription: null })
    );
    expect(await claimGuestPurchase(ID, "user_1")).toBe("cohort");
  });

  it("LOW 3: a cancel that fails after the claim keeps the claim and tells the founder", async () => {
    rules.endReplacedPlans.mockRejectedValueOnce(new Error("Synthetic Stripe failure"));
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      paid({ metadata: { guest: "1", planId: "private-10", term: "once" }, subscription: null })
    );
    expect(await claimGuestPurchase(ID, "user_1")).toBe("ok");
    expect(stripe.checkout.sessions.update).toHaveBeenCalled();
    expect(rules.alert).toHaveBeenCalledWith(
      `guest-plan-end:${ID}`,
      "plan-cancel-failed",
      expect.anything()
    );
  });

  it("LOW E: saves the claim and the customer before cancelling the old plan", async () => {
    const order: string[] = [];
    stripe.customers.update.mockImplementationOnce(async () => (order.push("customer"), {}));
    stripe.checkout.sessions.update.mockImplementationOnce(async () => (order.push("claim"), {}));
    rules.endReplacedPlans.mockImplementationOnce(async () => (order.push("cancel"), []));
    stripe.checkout.sessions.retrieve.mockResolvedValue(
      paid({ metadata: { guest: "1", planId: "private-10", term: "once" }, subscription: null })
    );
    expect(await claimGuestPurchase(ID, "user_1")).toBe("ok");
    expect(order).toEqual(["customer", "claim", "cancel"]);
  });

  it("refuses a link that is not a paid guest purchase", async () => {
    stripe.checkout.sessions.retrieve.mockRejectedValue(new Error("No such session"));
    expect(await claimGuestPurchase(ID, "user_1")).toBe("missing");
  });
});
