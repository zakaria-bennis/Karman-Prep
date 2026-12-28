import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  event: {} as { type: string; data: { object: unknown } },
  error: null as null | Error,
  rows: true,
  clientError: false,
  email: null as null | string,
  // when set, `subscriptions` behaves like a small table keyed on the Stripe subscription id
  store: null as null | Map<string, Record<string, unknown>>,
  sentryMessage: vi.fn(),
  writes: vi.fn(),
  welcome: vi.fn(),
  grant: vi.fn(),
  hours: vi.fn(),
  settle: vi.fn(),
  schedule: vi.fn(async () => "sub_sched_fixture"),
  cohort: new Set<string>(),
  order: [] as string[],
  endPlans: vi.fn(),
  /** Stripe's plan as it is now, when it differs from what the event carried. */
  fresh: null as null | Record<string, unknown>,
  stripeUpdate: vi.fn(async () => ({})),
  overPrivate: vi.fn(async () => {}),
  cohortAlert: vi.fn(async () => {}),
  billing: {
    alertCheckoutSale: vi.fn(),
    onBankPaymentFailed: vi.fn(),
    onInstallmentInvoice: vi.fn(),
    onRefund: vi.fn(),
    onSchoolSubscription: vi.fn(async () => false),
  },
  installments: vi.fn(async (_id: string) => false),
  secondPro: vi.fn(async (_clerkId: string, _subscriptionId: string) => {}),
}));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: m.sentryMessage,
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    webhooks: { constructEventAsync: async () => m.event },
    subscriptions: { retrieve: async () => m.fresh ?? m.event.data.object, update: m.stripeUpdate },
    refunds: { list: async () => ({ data: [{ id: "re_fixture", amount: 100, created: 1 }] }) },
  },
}));
vi.mock("@/lib/billing/welcome", () => ({ welcomeStudent: m.welcome }));
const ended = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/mail/billing", () => ({ planEnded: ended }));
vi.mock("@/lib/plans", () => ({ recordPurchaseGrant: m.grant }));
vi.mock("@/lib/schedule/hours", () => ({ recordHoursPayment: m.hours }));
vi.mock("@/lib/reserve/service", () => ({
  settleReservation: m.settle,
  reservationExpired: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/installment-schedule", () => ({
  scheduleCohortInstallments: m.schedule,
}));
vi.mock("@/lib/billing/stripe-events", () => m.billing);
vi.mock("@/lib/billing/two-pro", () => ({ alertSecondPro: m.secondPro }));
vi.mock("@/lib/billing/installments-ended", () => ({ onInstallmentsChange: m.installments }));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async (clerkId: string) => m.cohort.has(clerkId),
  endPlanOrAlert: m.endPlans,
  replacesRenewing: (planId: string) => ["cohort", "private-10", "private-20"].includes(planId),
  alertCohortOverPrivate: m.overPrivate,
}));
vi.mock("@/lib/checkout/plan-pay", () => ({ alertCohortPackage: m.cohortAlert }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    if (m.clientError) throw new Error("Synthetic client failure");
    return {
      from: (table: string) => {
        let updating = false;
        let key = "";
        let change: Record<string, unknown> = {};
        const store = table === "subscriptions" ? m.store : null;
        const query = {
          upsert: (payload: Record<string, unknown>, options: unknown) => {
            m.writes(table, "upsert", payload, options);
            if (store) {
              const id = String(payload.stripe_subscription_id);
              store.set(id, { ...store.get(id), ...payload });
            }
            return query;
          },
          update: (payload: Record<string, unknown>) => {
            m.writes(table, "update", payload);
            updating = true;
            change = payload;
            return query;
          },
          select: () => query,
          eq: (_column: string, value: string) => {
            key = value;
            return query;
          },
          single: async () => ({
            data: m.rows ? { id: "persisted-fixture" } : null,
            error: m.error,
          }),
          maybeSingle: async () => {
            if (store && updating) {
              const row = store.get(key);
              if (row) store.set(key, { ...row, ...change });
              return { data: row ? { ...row, id: key } : null, error: m.error };
            }
            if (store) return { data: store.get(key) ?? null, error: null };
            if (updating)
              return { data: m.rows ? { id: "persisted-fixture" } : null, error: m.error };
            if (table === "subscriptions") return { data: null, error: null };
            return { data: m.email ? { email: m.email } : null, error: null };
          },
        };
        return query;
      },
    };
  },
}));
import { POST } from "./route";
const PERIOD_END = 1798761600; // 2027-01-01T00:00:00Z
const subscription = (
  meta: Record<string, string> = { userId: "synthetic", planId: "pro", term: "month" },
  priceMeta: Record<string, string> = { plan_id: "pro", term: "month" }
) => ({
  id: "sub_fixture",
  customer: "cus_fixture",
  created: 1764547200, // 2025-12-01T00:00:00Z
  status: "active",
  metadata: meta,
  items: { data: [{ current_period_end: PERIOD_END, price: { metadata: priceMeta } }] },
});
const session = (overrides: Record<string, unknown> = {}) => ({
  id: "cs_fixture",
  mode: "payment",
  payment_status: "paid",
  metadata: { userId: "synthetic", planId: "cohort", term: "once" },
  ...overrides,
});
const request = () =>
  new Request("https://example.invalid/api/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": "synthetic-verified-by-mock" },
    body: "{}",
  });
const events = [
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "charge.refunded",
];
function setEvent(type: string, object?: unknown) {
  m.event = {
    type,
    data: {
      object:
        object ??
        (type === "charge.refunded" ? { id: "ch_fixture", metadata: {} } : subscription()),
    },
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "synthetic-not-a-secret");
  m.error = null;
  m.rows = true;
  m.clientError = false;
  m.email = null;
  m.store = null;
  m.fresh = null;
  m.grant.mockResolvedValue(undefined);
  setEvent(events[0]);
  vi.stubGlobal("fetch", () => {
    throw new Error("Network disabled in regression test");
  });
});
it.each(events)("returns retryable failure when %s persistence errors", async (type) => {
  setEvent(type);
  m.error = new Error("Synthetic database rejection");
  expect((await POST(request())).status).toBe(500);
  expect(m.welcome).not.toHaveBeenCalled();
});
it.each(events.filter((e) => e !== "customer.subscription.deleted"))(
  "does not acknowledge an unpersisted %s row",
  async (type) => {
    setEvent(type);
    m.rows = false;
    expect((await POST(request())).status).toBe(500);
  }
);
describe("Pro for 12 months, one payment that does not renew", () => {
  const year = (over: Record<string, unknown> = {}) => ({
    ...subscription(
      { userId: "synthetic", planId: "pro", term: "month" },
      { plan_id: "pro", term: "year" }
    ),
    ...over,
  });
  const send = async (type: string, sub: unknown) => {
    setEvent(type, sub);
    return (await POST(request())).status;
  };

  it("is set to end with its 12 months, bought so or changed to it later, once saved", async () => {
    expect(await send("customer.subscription.updated", year())).toBe(200);
    expect(m.stripeUpdate).toHaveBeenCalledExactlyOnceWith("sub_fixture", {
      cancel_at_period_end: true,
    });
    expect(m.writes).toHaveBeenCalled();
  });

  it("a free trial is never cut short: the end is set once the 12 months are paid for", async () => {
    await send("customer.subscription.created", year({ status: "trialing" }));
    expect(m.stripeUpdate).not.toHaveBeenCalled();
    await send("customer.subscription.updated", year());
    expect(m.stripeUpdate).toHaveBeenCalledOnce();
  });

  it("a plan that already ends, and one that renews, are left alone", async () => {
    await send("customer.subscription.updated", year({ cancel_at_period_end: true }));
    await send("customer.subscription.updated", year({ cancel_at: PERIOD_END }));
    await send("customer.subscription.updated", subscription());
    expect(m.stripeUpdate).not.toHaveBeenCalled();
  });

  it("asks Stripe to send the event again when the end was refused", async () => {
    m.stripeUpdate.mockRejectedValueOnce(new Error("Synthetic Stripe outage"));
    expect(await send("customer.subscription.updated", year())).toBe(500);
  });
});
describe("a subscription that ends", () => {
  it("tells the person whose plan it was, once its row says so", async () => {
    const sub = subscription();
    const row = { user_id: "clerk_fixture", plan_id: "tutor-affiliate" };
    m.store = new Map([[String(sub.id), row]]);
    ended.mockClear();
    setEvent("customer.subscription.deleted", sub);
    expect((await POST(request())).status).toBe(200);
    expect(ended).toHaveBeenCalledWith(expect.objectContaining(row), sub.id);
  });
  it("a Cohort installment schedule (never a row) is acknowledged, with nothing written or warned", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    setEvent(
      "customer.subscription.deleted",
      subscription(
        {
          userId: "synthetic",
          planId: "cohort",
          term: "installments",
          checkout_session: "cs_fixture",
        },
        {}
      )
    );
    m.rows = false;
    expect((await POST(request())).status).toBe(200);
    // the one update matched no row, so nothing changed; no warning for a schedule
    expect(m.writes.mock.calls.filter((c) => c[1] !== "update")).toEqual([]);
    expect(warn.mock.calls.flat().join(" ")).not.toContain("no saved row");
    warn.mockRestore();
  });

  it("a Cohort installment plan's end goes to its own handler, and stops there", async () => {
    m.installments.mockResolvedValueOnce(true);
    setEvent("customer.subscription.deleted");
    expect((await POST(request())).status).toBe(200);
    expect(m.installments).toHaveBeenCalledWith("sub_fixture");
    expect(m.writes).not.toHaveBeenCalled();
    m.installments.mockResolvedValueOnce(true);
    setEvent("customer.subscription.updated");
    expect((await POST(request())).status).toBe(200);
    expect(m.installments).toHaveBeenCalledTimes(2);
    expect(m.writes).not.toHaveBeenCalled();
  });

  it("a known plan is still canceled", async () => {
    setEvent("customer.subscription.deleted");
    expect((await POST(request())).status).toBe(200);
    expect(m.writes).toHaveBeenCalledWith(
      "subscriptions",
      "update",
      expect.objectContaining({ status: "canceled" })
    );
  });

  it("any other plan with no row is acknowledged and logged once, by its Stripe id only", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    setEvent("customer.subscription.deleted");
    m.rows = false;
    expect((await POST(request())).status).toBe(200);
    const lines = warn.mock.calls.map((c) => c.join(" ")).filter((l) => l.includes("no saved row"));
    expect(lines).toEqual(["[webhook] subscription sub_fixture ended with no saved row"]);
    expect(m.sentryMessage).toHaveBeenCalledWith(
      "[webhook] subscription sub_fixture ended with no saved row",
      "warning"
    );
    // saved as canceled, so a late created event cannot start it again
    expect(m.writes).toHaveBeenCalledWith(
      "subscriptions",
      "upsert",
      expect.objectContaining({
        stripe_subscription_id: "sub_fixture",
        status: "canceled",
        // Stripe's own start date, so the row never reads as the student's newest plan
        created_at: "2025-12-01T00:00:00.000Z",
      }),
      { onConflict: "stripe_subscription_id" }
    );
    warn.mockRestore();
  });

  it("a schedule or a known plan sends Sentry nothing", async () => {
    setEvent("customer.subscription.deleted");
    await POST(request());
    expect(m.sentryMessage).not.toHaveBeenCalled();
  });

  it("deleted, then a late created: no live row, and no welcome", async () => {
    m.store = new Map();
    setEvent("customer.subscription.deleted");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await POST(request())).status).toBe(200);
    setEvent("customer.subscription.created");
    expect((await POST(request())).status).toBe(200);
    expect(m.store.get("sub_fixture")?.status).toBe("canceled");
    expect(m.welcome).not.toHaveBeenCalled();
  });

  it("an updated event after the cancel does not bring the plan back", async () => {
    m.store = new Map();
    setEvent("customer.subscription.created");
    await POST(request());
    expect(m.store.get("sub_fixture")?.status).toBe("active");
    setEvent("customer.subscription.deleted");
    await POST(request());
    setEvent("customer.subscription.updated", { ...subscription(), status: "past_due" });
    expect((await POST(request())).status).toBe(200);
    expect(m.store.get("sub_fixture")?.status).toBe("canceled");
  });

  it("created then updated still save as before", async () => {
    m.store = new Map();
    setEvent("customer.subscription.created");
    await POST(request());
    setEvent("customer.subscription.updated", { ...subscription(), status: "past_due" });
    await POST(request());
    expect(m.store.get("sub_fixture")?.status).toBe("past_due");
  });

  it("a read error still asks Stripe to retry", async () => {
    setEvent("customer.subscription.deleted");
    m.error = new Error("Synthetic database rejection");
    expect((await POST(request())).status).toBe(500);
  });
});
it.each(events)("acknowledges a successfully persisted %s", async (type) => {
  setEvent(type);
  const res = await POST(request());
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ received: true });
});
it("uses Stripe subscription identity for idempotent repeat upserts", async () => {
  await POST(request());
  await POST(request());
  expect(m.writes).toHaveBeenCalledWith(
    "subscriptions",
    "upsert",
    expect.objectContaining({ stripe_subscription_id: "sub_fixture" }),
    { onConflict: "stripe_subscription_id" }
  );
});
it("stores the plan id, billing term, status and period end", async () => {
  await POST(request());
  expect(m.writes).toHaveBeenCalledWith(
    "subscriptions",
    "upsert",
    {
      user_id: "synthetic",
      stripe_customer_id: "cus_fixture",
      stripe_subscription_id: "sub_fixture",
      plan_id: "pro",
      billing_term: "month",
      status: "active",
      current_period_end: "2027-01-01T00:00:00.000Z",
      cancel_at_period_end: false,
      cancel_at: null,
      canceled_at: null,
    },
    { onConflict: "stripe_subscription_id" }
  );
});
it("stores a plan set to end at the close of its paid time, still active until then", async () => {
  setEvent("customer.subscription.updated", {
    ...subscription(),
    cancel_at_period_end: true,
    cancel_at: PERIOD_END,
  });
  expect((await POST(request())).status).toBe(200);
  expect(m.writes).toHaveBeenCalledWith(
    "subscriptions",
    "upsert",
    expect.objectContaining({
      status: "active",
      cancel_at_period_end: true,
      cancel_at: "2027-01-01T00:00:00.000Z",
    }),
    { onConflict: "stripe_subscription_id" }
  );
});
it("takes the term from the price when it differs from the subscription's own note", async () => {
  setEvent(
    "customer.subscription.updated",
    subscription(
      { userId: "synthetic", planId: "pro", term: "month" },
      { plan_id: "pro", term: "quarter" }
    )
  );
  expect((await POST(request())).status).toBe(200);
  expect(m.writes).toHaveBeenCalledWith(
    "subscriptions",
    "upsert",
    expect.objectContaining({ plan_id: "pro", billing_term: "quarter" }),
    { onConflict: "stripe_subscription_id" }
  );
});
it.each([
  ["no userId", { planId: "pro", term: "month" }, {}],
  [
    "a Practice plan, which is no longer sold",
    { userId: "synthetic", planId: "practice", term: "month" },
    { plan_id: "practice", term: "month" },
  ],
  ["an old tier id", { userId: "synthetic", tier: "group" }, {}],
  ["a one-time plan", { userId: "synthetic", planId: "cohort", term: "month" }, {}],
  ["no term", { userId: "synthetic", planId: "pro" }, {}],
])("skips a subscription with %s without writing", async (_label, meta, priceMeta) => {
  setEvent("customer.subscription.created", subscription(meta, priceMeta));
  const res = await POST(request());
  expect(res.status).toBe(200);
  expect(m.writes).not.toHaveBeenCalled();
  expect(m.welcome).not.toHaveBeenCalled();
});
it("welcomes a new student plan by email, and never a tutor's plan", async () => {
  expect((await POST(request())).status).toBe(200);
  expect(m.welcome).toHaveBeenCalledTimes(1);
  m.welcome.mockClear();
  setEvent(
    "customer.subscription.created",
    subscription(
      { userId: "synthetic", planId: "tutor-affiliate", term: "month" },
      { plan_id: "tutor-affiliate", term: "month" }
    )
  );
  expect((await POST(request())).status).toBe(200);
  expect(m.writes).toHaveBeenCalledWith(
    "subscriptions",
    "upsert",
    expect.objectContaining({ plan_id: "tutor-affiliate" }),
    { onConflict: "stripe_subscription_id" }
  );
  expect(m.welcome).not.toHaveBeenCalled();
});
it("looks for a second live Pro once one is recorded, and is sent again if the alert fails", async () => {
  m.secondPro.mockRejectedValueOnce(new Error("Synthetic email failure"));
  for (const status of [500, 200]) expect((await POST(request())).status).toBe(status);
  setEvent("customer.subscription.updated", { ...subscription(), status: "incomplete" });
  await POST(request());
  expect(m.secondPro.mock.calls).toEqual(Array(2).fill(["synthetic", "sub_fixture"]));
});
it("records a purchase grant for a paid one-payment checkout", async () => {
  setEvent("checkout.session.completed", session());
  expect((await POST(request())).status).toBe(200);
  expect(m.grant).toHaveBeenCalledWith({
    userId: "synthetic",
    planId: "cohort",
    checkoutSessionId: "cs_fixture",
  });
  // the Cohort on top of Private hours is checked for the founder, the bank's late payment included
  expect(m.overPrivate).toHaveBeenCalledWith("synthetic", "cs_fixture");
});
it("365: a failing Cohort-over-Private check never holds up the installments or the sale alert", async () => {
  m.overPrivate.mockRejectedValueOnce(new Error("Synthetic read failure"));
  setEvent(
    "checkout.session.completed",
    session({ metadata: { userId: "synthetic", planId: "cohort", term: "installments" } })
  );
  expect((await POST(request())).status).toBe(500); // retried for the alert
  expect(m.schedule).toHaveBeenCalledTimes(1);
  expect(m.billing.alertCheckoutSale).toHaveBeenCalledTimes(1);
  expect(m.overPrivate).toHaveBeenCalledTimes(1);
});
it.each(["private-10", "private-20"])("records a %s purchase grant", async (planId) => {
  setEvent(
    "checkout.session.async_payment_succeeded",
    session({ metadata: { userId: "synthetic", planId, term: "once" } })
  );
  expect((await POST(request())).status).toBe(200);
  expect(m.grant).toHaveBeenCalledWith(expect.objectContaining({ planId }));
});
it("puts a package a parent paid for on the student's account, not the parent's", async () => {
  setEvent(
    "checkout.session.completed",
    session({
      metadata: { userId: "synthetic_kid", planId: "private-10", term: "once", buyerId: "mom" },
    })
  );
  expect((await POST(request())).status).toBe(200);
  expect(m.grant).toHaveBeenCalledWith({
    userId: "synthetic_kid",
    planId: "private-10",
    checkoutSessionId: "cs_fixture",
  });
});
describe("Private hours (founder, 2026-12-02)", () => {
  const packFor = (userId: string) =>
    session({ metadata: { userId, planId: "private-10", term: "once" } });
  beforeEach(() => {
    m.cohort = new Set();
    m.order = [];
    m.grant.mockImplementation(async () => void m.order.push("grant"));
    m.endPlans.mockImplementation(async () => {
      m.order.push("cancel");
      return ["Pro"];
    });
  });

  it("ends the student's Pro plan after the hours are granted, never before", async () => {
    setEvent("checkout.session.completed", packFor("synthetic"));
    expect((await POST(request())).status).toBe(200);
    expect(m.order).toEqual(["grant", "cancel"]);
    expect(m.endPlans).toHaveBeenCalledWith(
      "synthetic",
      expect.objectContaining({ id: "cs_fixture", planId: "private-10" })
    );
  });

  // a failed cancel tells the founder and is not thrown (endPlanOrAlert); only an alert that cannot be
  // sent throws, and then Stripe sends the event again
  it("asks Stripe to send the event again when the founder cannot be told; the hours stay granted", async () => {
    setEvent("checkout.session.completed", packFor("synthetic"));
    m.endPlans.mockRejectedValue(new Error("Synthetic Stripe failure"));
    expect((await POST(request())).status).toBe(500);
    expect(m.grant).toHaveBeenCalled();
  });

  it("ends no plan for a bank payment still on its way", async () => {
    setEvent("checkout.session.completed", { ...packFor("synthetic"), payment_status: "unpaid" });
    await POST(request());
    expect(m.endPlans).not.toHaveBeenCalled();
  });

  // billing test, 2026-12-17: the Cohort includes everything in Pro (offer.ts), so billing both is
  // double billing; a seat ends the plan as Private does, its deposit included
  it.each([
    ["paid in full", "once"],
    ["by its deposit", "installments"],
  ])("ends the student's Pro plan once a Cohort seat is paid %s", async (_, term) => {
    setEvent(
      "checkout.session.completed",
      session({ metadata: { userId: "synthetic", planId: "cohort", term } })
    );
    expect((await POST(request())).status).toBe(200);
    expect(m.order).toEqual(["grant", "cancel"]);
    expect(m.endPlans).toHaveBeenCalledWith(
      "synthetic",
      expect.objectContaining({ id: "cs_fixture", planId: "cohort" })
    );
  });

  it("MEDIUM 3: answers 500 so Stripe resends when the refund alert could not be sent", async () => {
    m.cohort = new Set(["synthetic_cohort"]);
    m.cohortAlert.mockRejectedValueOnce(new Error("Synthetic email failure"));
    setEvent("checkout.session.completed", packFor("synthetic_cohort"));
    expect((await POST(request())).status).toBe(500);
    expect(m.grant).not.toHaveBeenCalled();
  });

  it("a package whose bank payment lands after the SAT day began is kept like any other: no refund", async () => {
    // founder, 2026-12-08: the hours count toward the next SAT date once it is set. The webhook does
    // not judge the date: endReplacedPlans keeps Pro while the package gives no access (package-rules)
    setEvent("checkout.session.async_payment_succeeded", packFor("synthetic"));
    expect((await POST(request())).status).toBe(200);
    expect(m.grant).toHaveBeenCalledTimes(1);
    expect(m.endPlans).toHaveBeenCalledTimes(1);
    expect(m.billing.alertCheckoutSale).toHaveBeenCalledTimes(1);
    expect(m.cohortAlert).not.toHaveBeenCalled();
  });

  it("grants no hours to a Cohort student, and flags the payment to refund", async () => {
    m.cohort = new Set(["synthetic_cohort"]);
    setEvent("checkout.session.completed", packFor("synthetic_cohort"));
    expect((await POST(request())).status).toBe(200);
    expect(m.grant).not.toHaveBeenCalled();
    expect(m.endPlans).not.toHaveBeenCalled();
    expect(m.cohortAlert).toHaveBeenCalled();
  });
});
it("returns retryable failure when the purchase grant cannot be saved", async () => {
  setEvent("checkout.session.completed", session());
  m.grant.mockRejectedValue(new Error("Synthetic grant failure"));
  expect((await POST(request())).status).toBe(500);
});
it.each([
  ["a subscription checkout", { mode: "subscription" }],
  ["an unpaid checkout", { payment_status: "unpaid" }],
  ["a checkout with a renewing plan id", { metadata: { userId: "synthetic", planId: "pro" } }],
  ["a checkout without a userId", { metadata: { planId: "cohort" } }],
])("does not grant anything for %s", async (_label, overrides) => {
  setEvent("checkout.session.completed", session(overrides));
  expect((await POST(request())).status).toBe(200);
  expect(m.grant).not.toHaveBeenCalled();
});
it("keeps a purchase of tutoring hours, and grants no plan for it", async () => {
  m.hours.mockResolvedValue("5 hours");
  setEvent("payment_intent.succeeded", {
    id: "pi_fixture",
    metadata: { kind: "private_hours", userId: "synthetic", hours: "5" },
  });
  expect((await POST(request())).status).toBe(200);
  expect(m.hours).toHaveBeenCalledWith(expect.objectContaining({ id: "pi_fixture" }));
  expect(m.grant).not.toHaveBeenCalled();
});
it("leaves every other payment alone", async () => {
  setEvent("payment_intent.succeeded", { id: "pi_other", metadata: { reservationId: "r1" } });
  expect((await POST(request())).status).toBe(200);
  expect(m.hours).not.toHaveBeenCalled();
});
it("preserves retryable failure for unexpected errors outside the handler try block", async () => {
  m.clientError = true;
  expect((await POST(request())).status).toBe(500);
});
it("rejects an invalid signature before persistence", async () => {
  const res = await POST(
    new Request("https://example.invalid/api/stripe/webhook", { method: "POST", body: "{}" })
  );
  expect(res.status).toBe(400);
  expect(m.writes).not.toHaveBeenCalled();
});

it("tells the founder of a paid plan, a package or a cohort seat, by card or from a bank", async () => {
  setEvent("checkout.session.completed", session({ mode: "subscription" }));
  await POST(request());
  setEvent("checkout.session.async_payment_succeeded", session());
  (m.event as { created?: number }).created = 1_800_000_000;
  await POST(request());
  expect(m.billing.alertCheckoutSale.mock.calls.map((c) => c[1])).toEqual([false, true]);
  // a bank payment is judged late by when its money landed: this event's time
  expect(m.billing.alertCheckoutSale.mock.calls.map((c) => c[2])).toEqual([
    undefined,
    1_800_000_000,
  ]);
});

it("hands a failed bank payment, an installment's invoice and a refund to their rules", async () => {
  setEvent("checkout.session.async_payment_failed", session());
  expect((await POST(request())).status).toBe(200);
  setEvent("invoice.paid", { id: "in_1" });
  await POST(request());
  setEvent("invoice.payment_failed", { id: "in_2" });
  await POST(request());
  expect(m.billing.onBankPaymentFailed).toHaveBeenCalledTimes(1);
  expect(m.billing.onInstallmentInvoice.mock.calls.map((c) => c[1])).toEqual([true, false]);
});

it("leaves a school's renewal to the school rule, without a student subscription row", async () => {
  m.billing.onSchoolSubscription.mockResolvedValueOnce(true);
  setEvent("customer.subscription.updated", subscription({ school_id: "school_1" }));
  expect((await POST(request())).status).toBe(200);
  expect(m.writes).not.toHaveBeenCalled();
});

// A reserved seat paid with the deposit. The payment page marks the seat paid the moment the card
// goes through, usually before Stripe's message arrives; the three payments are scheduled only here.
const depositSeat = () =>
  session({
    metadata: { reservationId: "r1", planId: "cohort", term: "installments", programId: "p" },
  });
it.each(["paid", "already"])(
  "schedules a deposit seat's installments when the reservation is %s",
  async (outcome) => {
    m.settle.mockResolvedValue(outcome);
    setEvent("checkout.session.completed", depositSeat());
    expect((await POST(request())).status).toBe(200);
    expect(m.schedule).toHaveBeenCalledTimes(1);
  }
);
it("schedules nothing for a second payment of a seat another checkout already paid", async () => {
  m.settle.mockResolvedValue("duplicate");
  setEvent("checkout.session.completed", depositSeat());
  expect((await POST(request())).status).toBe(200);
  expect(m.schedule).not.toHaveBeenCalled();
});
it("schedules nothing for a reservation it cannot find, or for a seat paid in full", async () => {
  m.settle.mockResolvedValue("missing");
  setEvent("checkout.session.completed", depositSeat());
  await POST(request());
  m.settle.mockResolvedValue("already");
  setEvent(
    "checkout.session.completed",
    session({ metadata: { reservationId: "r1", planId: "cohort", term: "full" } })
  );
  await POST(request());
  expect(m.schedule).not.toHaveBeenCalled();
});

describe("review of PR 406 (2026-12-17)", () => {
  it("saves Stripe's plan as it is now: a late older event never puts an old term back", async () => {
    m.store = new Map();
    const year = subscription(
      { userId: "synthetic", planId: "pro", term: "year" },
      { plan_id: "pro", term: "year" }
    );
    // the newer event lands first, then an older one still saying monthly
    setEvent("customer.subscription.updated", year);
    await POST(request());
    m.fresh = year;
    setEvent("customer.subscription.updated", subscription());
    expect((await POST(request())).status).toBe(200);
    expect(m.store.get("sub_fixture")?.billing_term).toBe("year");
  });

  it("schedules a Cohort's payments before ending the old plan", async () => {
    m.order = [];
    m.schedule.mockImplementation(async () => (m.order.push("schedule"), "sub_sched"));
    m.endPlans.mockImplementation(async () => void m.order.push("end"));
    setEvent(
      "checkout.session.completed",
      session({ metadata: { userId: "synthetic", planId: "cohort", term: "installments" } })
    );
    expect((await POST(request())).status).toBe(200);
    expect(m.order).toEqual(["schedule", "end"]);
    expect(m.billing.alertCheckoutSale).toHaveBeenCalledTimes(1);
  });
});

it("refuses every event while the signing secret is not set", async () => {
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
  expect((await POST(request())).status).toBe(400);
});
