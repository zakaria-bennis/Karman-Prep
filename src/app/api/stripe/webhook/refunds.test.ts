// A refund: every one Stripe lists for the charge is recorded, then the refund rule runs.
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  refunds: vi.fn(),
  saved: vi.fn(),
  onRefund: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    webhooks: {
      constructEventAsync: async () => ({
        type: "charge.refunded",
        data: { object: { id: "ch_fixture", metadata: {} } },
      }),
    },
    refunds: { list: m.refunds },
  },
}));
vi.mock("@/lib/billing/stripe-events", () => ({ onRefund: m.onRefund }));
vi.mock("@/lib/billing/two-pro", () => ({}));
vi.mock("@/lib/billing/welcome", () => ({}));
vi.mock("@/lib/billing/installments-ended", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({}));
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
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        upsert: (row: Record<string, unknown>) => {
          m.saved(table, row.stripe_refund_id, row.amount_cents);
          return query;
        },
        maybeSingle: async () => ({ data: null, error: null }),
        single: async () => ({ data: { id: "persisted-fixture" }, error: null }),
      };
      return query;
    },
  }),
}));
import { POST } from "./route";
const post = () =>
  POST(
    new Request("https://example.invalid/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "synthetic-verified-by-mock" },
      body: "{}",
    })
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "synthetic-not-a-secret");
  m.refunds.mockResolvedValue({
    data: [
      { id: "re_1", amount: 4000, created: 1, status: "succeeded" },
      { id: "re_2", amount: 6000, created: 2, status: "pending" },
      { id: "re_3", amount: 9900, created: 3, status: "failed" },
    ],
  });
});

it("records every refund Stripe lists for the charge, but not one that sent nothing back", async () => {
  expect((await post()).status).toBe(200);
  expect(m.refunds).toHaveBeenCalledWith(expect.objectContaining({ charge: "ch_fixture" }));
  expect(m.saved.mock.calls).toEqual([
    ["refunds", "re_1", 4000],
    ["refunds", "re_2", 6000],
  ]);
});

it("applies the refund rule once, after the refunds are recorded", async () => {
  m.onRefund.mockImplementation(async () => {
    expect(m.saved).toHaveBeenCalledTimes(2);
  });
  expect((await post()).status).toBe(200);
  expect(m.onRefund).toHaveBeenCalledTimes(1);
});

it("answers 500 so Stripe resends when the refund alert could not be sent", async () => {
  m.onRefund.mockRejectedValueOnce(new Error("Synthetic email failure"));
  expect((await post()).status).toBe(500);
});
