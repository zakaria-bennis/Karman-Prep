// A payment disputed at the payer's bank: the founder hears when it opens and when it is settled.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  type: "",
  dispute: {} as Record<string, unknown>,
  charge: {} as Record<string, unknown>,
  alert: vi.fn(),
}));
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
      constructEventAsync: async () => ({
        type: m.type,
        // as the event saw it: an older state
        data: { object: { ...m.dispute, status: "needs_response" } },
      }),
    },
    disputes: { retrieve: async () => m.dispute },
    charges: { retrieve: async () => m.charge },
  },
}));
vi.mock("@/lib/billing/alerts", () => ({
  alertUntilSent: m.alert,
  buyerOf: async (id: string | null, phone: string | null) => ({
    ...{ name: id ? "Dana Lee" : null, email: id ? "dana@example.com" : null },
    ...{ phone, role: id ? "parent" : null },
  }),
}));
vi.mock("@/lib/billing/stripe-events", () => ({ planLabel: () => "Private 20" }));
vi.mock("@/lib/billing/given-back", () => ({}));
vi.mock("@/lib/billing/two-pro", () => ({}));
vi.mock("@/lib/billing/welcome", () => ({}));
vi.mock("@/lib/billing/installments-ended", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({}));
vi.mock("@/lib/checkout/plan-pay", () => ({}));
vi.mock("@/lib/integrations/stripe/installment-schedule", () => ({}));
vi.mock("@/lib/mail/billing", () => ({}));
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
  m.alert.mockReset();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "synthetic-not-a-secret");
  m.dispute = {
    id: "dp_fixture",
    charge: "ch_fixture1",
    amount: 249500,
    status: "needs_response",
    reason: "product_not_received",
    evidence_details: { due_by: Date.UTC(2027, 0, 8, 18) / 1000 },
  };
  m.charge = {
    billing_details: { name: "D Lee", email: "card@example.com", phone: null },
    payment_intent: { metadata: { planId: "private-20", userId: "kid", buyerId: "dana" } },
  };
});

it("tells the founder of a dispute, once, with the day to answer by", async () => {
  expect((await post("charge.dispute.created")).status).toBe(200);
  const [key, kind, text] = m.alert.mock.calls[0];
  expect([key, kind]).toEqual(["dispute:dp_fixture:opened", "dispute"]);
  expect(text.subject).toBe("Payment DISPUTED: $2,495, Dana Lee, answer by January 8");
  expect(text.lines.join("\n")).toMatch(/for Private 20[^]*product not received[^]*ch_fixture1/);
});

it("names the payer from the card when the payment names no account", async () => {
  m.charge.payment_intent = { metadata: {} };
  await post("charge.dispute.created");
  expect(m.alert.mock.calls[0][2].lines).toContain("Email: card@example.com");
});

it.each([
  ["lost", "Dispute LOST", "gave the $2,495 payment for Private 20 back"],
  ["won", "Dispute settled", "the money stays with Karman"],
  ["prevented", "Dispute settled", "Stripe says where the money is"],
])("says how it ended: %s", async (status, subject, line) => {
  m.dispute.status = status;
  await post("charge.dispute.closed");
  const [key, , text] = m.alert.mock.calls[0];
  expect(key).toBe("dispute:dp_fixture:closed");
  expect(text.subject).toContain(subject);
  expect(text.lines.join("\n")).toContain(line);
});

it("answers 500 so Stripe sends it again when the alert did not go", async () => {
  m.alert.mockRejectedValueOnce(new Error("Synthetic email failure"));
  expect((await post("charge.dispute.created")).status).toBe(500);
});
