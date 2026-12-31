// A dispute's messages reach the rule for them, and one that could not be handled is asked for again.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ type: "", onDispute: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    webhooks: {
      constructEventAsync: async () => ({ type: m.type, data: { object: { id: "dp_fixture" } } }),
    },
  },
}));
vi.mock("@/lib/billing/disputes", () => ({ onDispute: m.onDispute }));
vi.mock("@/lib/billing/stripe-events", () => ({}));
vi.mock("@/lib/billing/given-back", () => ({}));
vi.mock("@/lib/billing/two-pro", () => ({}));
vi.mock("@/lib/billing/welcome", () => ({}));
vi.mock("@/lib/billing/installments-ended", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({}));
vi.mock("@/lib/checkout/plan-pay", () => ({}));
vi.mock("@/lib/integrations/stripe/installment-schedule", () => ({}));
vi.mock("@/lib/mail/billing", () => ({}));
vi.mock("@/lib/mail/plan-told", () => ({}));
vi.mock("@/lib/plans", () => ({}));
vi.mock("@/lib/reserve/service", () => ({}));
vi.mock("@/lib/schedule/hours", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { POST } from "./route";

const post = (type: string) => {
  m.type = type;
  return POST(
    new Request("https://example.invalid/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "synthetic-verified-by-mock" },
      body: "{}",
    })
  );
};
beforeEach(() => {
  m.onDispute.mockReset();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "synthetic-not-a-secret");
});

it.each(["created", "funds_withdrawn", "closed"])("handles %s", async (what) => {
  expect((await post(`charge.dispute.${what}`)).status).toBe(200);
  expect(m.onDispute).toHaveBeenCalledExactlyOnceWith({ id: "dp_fixture" });
});

it("answers 500 so Stripe sends it again when something was not kept or sent", async () => {
  m.onDispute.mockRejectedValueOnce(new Error("Synthetic failure"));
  expect((await post("charge.dispute.created")).status).toBe(500);
});
