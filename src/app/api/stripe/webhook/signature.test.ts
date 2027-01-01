// Only a message Stripe signed is read. The check is Stripe's own, with a made-up secret.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ bankFailed: vi.fn(async () => {}), secret: "whsec_made_up" }));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/client", async () => {
  const { default: Stripe } = await import("stripe");
  return { stripe: new Stripe("sk_test_made_up") };
});
vi.mock("@/lib/billing/stripe-events", () => ({ onBankPaymentFailed: m.bankFailed }));
vi.mock("@/lib/plans", () => ({}));
vi.mock("@/lib/reserve/service", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import Stripe from "stripe";
import { POST } from "./route";

const body = JSON.stringify({
  id: "evt_fixture",
  object: "event",
  type: "checkout.session.async_payment_failed",
  data: { object: { id: "cs_fixture", mode: "payment", metadata: {} } },
});
const signed = (secret: string, timestamp = Math.floor(Date.now() / 1000)) =>
  new Stripe("sk_test_made_up").webhooks.generateTestHeaderString({
    payload: body,
    secret,
    timestamp,
  });
const arrive = async (signature: string | null, sent = body) =>
  (
    await POST(
      new Request("https://example.invalid/api/stripe/webhook", {
        method: "POST",
        ...(signature ? { headers: { "stripe-signature": signature } } : {}),
        body: sent,
      })
    )
  ).status;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", m.secret);
});

it("reads a message signed with our secret", async () => {
  expect(await arrive(signed(m.secret))).toBe(200);
  expect(m.bankFailed).toHaveBeenCalledTimes(1);
});

it("refuses one with no signature, another's, an old one, or changed words", async () => {
  expect(await arrive(null)).toBe(400);
  expect(await arrive(signed("whsec_another"))).toBe(400);
  expect(await arrive(signed(m.secret, 1_700_000_000))).toBe(400);
  expect(await arrive(signed(m.secret), body.replace("cs_fixture", "cs_changed"))).toBe(400);
  expect(m.bankFailed).not.toHaveBeenCalled();
});

it("refuses every message while the signing secret is not set", async () => {
  const good = signed(m.secret);
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
  expect(await arrive(good)).toBe(400);
});
