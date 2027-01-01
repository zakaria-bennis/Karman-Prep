// Pro for 12 months is one payment that does not renew: the webhook sets it to end with its 12 months, never
// with its free days. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  event: {} as { type: string; data: { object: unknown } },
  update: vi.fn(async () => ({})),
  saved: vi.fn(),
}));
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
const send = async (sub: unknown, type = "customer.subscription.updated") => {
  m.event = { type, data: { object: sub } };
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

it("is set to end with its 12 months, also when another plan was changed to it, once saved", async () => {
  expect(await send(plan("year"))).toBe(200);
  expect(m.saved).toHaveBeenCalledWith("year", "active");
  expect(m.update).toHaveBeenCalledExactlyOnceWith("sub_fixture", { cancel_at_period_end: true });
});

it("a free trial is never cut short: the end is set once the 12 months are paid for", async () => {
  await send(plan("year", { status: "trialing" }), "customer.subscription.created");
  expect(m.update).not.toHaveBeenCalled();
  await send(plan("year"));
  expect(m.update).toHaveBeenCalledOnce();
});

it("a plan that already ends, and one that renews, are left alone", async () => {
  await send(plan("year", { cancel_at_period_end: true }));
  await send(plan("year", { cancel_at: PERIOD_END }));
  await send(plan("month"));
  await send(plan("quarter"));
  expect(m.saved).toHaveBeenCalledTimes(4);
  expect(m.update).not.toHaveBeenCalled();
});

it("asks Stripe to send the event again when the end was refused", async () => {
  m.update.mockRejectedValueOnce(new Error("Synthetic Stripe outage"));
  expect(await send(plan("year"))).toBe(500);
});
