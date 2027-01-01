// A Cohort seat paid on two payment pages (2027-01-01): the second payment gives nothing, and says it goes back.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  grant: vi.fn(async () => {}),
  schedule: vi.fn(async () => "sub_sched_fixture"),
  sale: vi.fn(async () => {}),
  seatPaidAlready: vi.fn(async () => false),
  lostTheSeat: vi.fn(async () => false),
  tellSeatPaidTwice: vi.fn(async () => {}),
}));
const event = {
  type: "checkout.session.completed",
  data: {
    object: {
      id: "cs_fixture",
      mode: "payment",
      payment_status: "paid",
      metadata: { userId: "synthetic", planId: "cohort", term: "installments" },
    },
  },
};
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { webhooks: { constructEventAsync: async () => event } },
}));
vi.mock("@/lib/mail/billing", () => ({}));
vi.mock("@/lib/mail/plan-told", () => ({}));
vi.mock("@/lib/plans", () => ({ recordPurchaseGrant: m.grant }));
vi.mock("@/lib/reserve/service", () => ({}));
vi.mock("@/lib/integrations/stripe/installment-schedule", () => ({
  scheduleCohortInstallments: m.schedule,
}));
vi.mock("@/lib/billing/stripe-events", () => ({ alertCheckoutSale: m.sale }));
vi.mock("@/lib/checkout/package-rules", () => ({
  endPlanOrAlert: vi.fn(),
  replacesRenewing: () => true,
  alertCohortOverPrivate: vi.fn(async () => {}),
}));
vi.mock("@/lib/checkout/cohort-twice", () => m);
vi.mock("@/lib/plans/cohort-deposits", () => ({ keepDeposit: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { POST } from "./route";

const arrive = async () =>
  (
    await POST(
      new Request("https://example.invalid/api/stripe/webhook", {
        method: "POST",
        headers: { "stripe-signature": "synthetic-verified-by-mock" },
        body: "{}",
      })
    )
  ).status;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "synthetic-not-a-secret");
});

it("the first payment gives the seat and its installments", async () => {
  expect(await arrive()).toBe(200);
  expect(m.grant).toHaveBeenCalledTimes(1);
  expect(m.schedule).toHaveBeenCalledTimes(1);
  expect(m.tellSeatPaidTwice).not.toHaveBeenCalled();
});

it("a payment for a seat already paid gives nothing", async () => {
  m.seatPaidAlready.mockResolvedValueOnce(true);
  expect(await arrive()).toBe(200);
  expect(m.grant).not.toHaveBeenCalled();
  expect(m.schedule).not.toHaveBeenCalled();
  expect(m.sale).not.toHaveBeenCalled();
  expect(m.tellSeatPaidTwice).toHaveBeenCalledTimes(1);
});

it("the later of two payments in the same second makes no installments", async () => {
  m.lostTheSeat.mockResolvedValueOnce(true);
  expect(await arrive()).toBe(200);
  expect(m.schedule).not.toHaveBeenCalled();
  expect(m.sale).not.toHaveBeenCalled();
  expect(m.tellSeatPaidTwice).toHaveBeenCalledTimes(1);
});
