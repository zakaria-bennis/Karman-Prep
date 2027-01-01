// One free trial per card: Stripe's own message checks a plan before it is saved. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  event: {} as { type: string; data: { object: unknown } },
  update: vi.fn(async () => ({})),
  saved: vi.fn(),
  check: vi.fn(),
  tracked: vi.fn(async (_step: string, _who: string) => {}),
}));
vi.mock("@/lib/analytics/server", () => ({ trackServer: m.tracked }));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    webhooks: { constructEventAsync: async () => m.event },
    subscriptions: { retrieve: async () => m.event.data.object, update: m.update },
  },
}));
vi.mock("@/lib/billing/stripe-events", () => ({ onSchoolSubscription: async () => false }));
vi.mock("@/lib/billing/one-trial", () => ({ oneTrialPerCard: m.check }));
vi.mock("@/lib/billing/two-pro", () => ({
  alertSecondPro: async () => {},
  endSecondTrial: async () => false,
}));
vi.mock("@/lib/billing/welcome", () => ({ welcomeStudent: async () => {} }));
vi.mock("@/lib/billing/installments-ended", () => ({ onInstallmentsChange: async () => false }));
vi.mock("@/lib/checkout/package-rules", () => ({ holdsCohort: async () => false }));
vi.mock("@/lib/checkout/plan-pay", () => ({}));
vi.mock("@/lib/integrations/stripe/installment-schedule", () => ({}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mail/billing", () => ({}));
vi.mock("@/lib/mail/plan-told", () => ({}));
vi.mock("@/lib/plans", () => ({}));
vi.mock("@/lib/reserve/service", () => ({}));
vi.mock("@/lib/schedule/hours", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        upsert: (row: Record<string, unknown>) => (m.saved(row.billing_term, row.status), query),
        maybeSingle: async () => ({ data: null, error: null }),
        single: async () => ({ data: { id: "persisted-fixture" }, error: null }),
      };
      return query;
    },
  }),
}));
import { POST } from "./route";

const PERIOD_END = 1798761600;
/** A plan sold on `term`; it was bought by the month, so a change made in Stripe is read from its price. */
const plan = (term: string, over: Record<string, unknown> = {}) => ({
  id: "sub_fixture",
  customer: "cus_fixture",
  created: 1764547200,
  status: "active",
  metadata: { userId: "synthetic", planId: "pro", term: "month" },
  items: {
    data: [{ current_period_end: PERIOD_END, price: { metadata: { plan_id: "pro", term } } }],
  },
  ...over,
});
const send = async (sub: unknown, type = "customer.subscription.updated", before?: string) => {
  const was = before ? { previous_attributes: { status: before } } : {};
  m.event = { type, data: { object: sub, ...was } };
  const answer = await POST(
    new Request("https://example.invalid/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "synthetic-verified-by-mock" },
      body: "{}",
    })
  );
  return answer.status;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "synthetic-not-a-secret");
});

it("saves the plan as it stands once its card has been checked", async () => {
  m.check.mockImplementation(async (sub: object) => ({ ...sub, status: "active" }));
  const begun = plan("month", { status: "trialing" });
  expect(await send(begun, "customer.subscription.created")).toBe(200);
  expect(m.check).toHaveBeenCalledExactlyOnceWith(begun);
  expect(m.saved).toHaveBeenCalledExactlyOnceWith("month", "active");
});

it("a first payment that failed is saved as past due, which is not Pro", async () => {
  m.check.mockImplementation(async (sub: object) => ({ ...sub, status: "past_due" }));
  await send(plan("month", { status: "trialing" }), "customer.subscription.created");
  expect(m.saved).toHaveBeenCalledExactlyOnceWith("month", "past_due");
});

it("12 months charged on the first day are set to end with those 12 months", async () => {
  m.check.mockImplementation(async (sub: object) => ({ ...sub, status: "active" }));
  await send(plan("year", { status: "trialing" }), "customer.subscription.created");
  expect(m.update).toHaveBeenCalledExactlyOnceWith("sub_fixture", { cancel_at_period_end: true });
});

it("counts a free trial as a trial, and as paid only when it ends in a plan", async () => {
  m.check.mockImplementation(async (sub: object) => sub);
  await send(plan("month", { status: "trialing" }), "customer.subscription.created");
  await send(plan("month"), "customer.subscription.updated", "trialing");
  // a late card put right was counted the first time
  await send(plan("month"), "customer.subscription.updated", "past_due");
  expect(m.tracked.mock.calls.map((c) => c[0])).toEqual(["trial_started", "paid"]);
});
