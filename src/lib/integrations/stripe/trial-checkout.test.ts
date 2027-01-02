// Both checkouts that can start with free days say the one-trial rule and mark the plan with it.
import { beforeEach, expect, it, vi } from "vitest";
import { PRO_PLAN, formatPrice, oneTrialRule } from "@/lib/marketing/offer";

const m = vi.hoisted(() => ({ create: vi.fn(async (_: unknown) => ({ id: "cs_test_1" })) }));
vi.mock("stripe", () => {
  class Fake {
    static createFetchHttpClient = () => ({});
    checkout = { sessions: { create: m.create } };
    prices = { list: async () => ({ data: [price] }) };
    paymentMethodConfigurations = { list: async () => ({ data: [] }) };
    accounts = { retrieveCurrent: async () => ({ capabilities }) };
  }
  return { default: Fake };
});
import { createCheckoutSession, createPlanPaySession } from "./client";
import { findStripePrice } from "./prices";

const spec = findStripePrice("pro", "month")!;
const RULE = oneTrialRule(PRO_PLAN.name, formatPrice(spec.amount));
const capabilities = Object.fromEntries(
  ["klarna", "affirm", "us_bank_account_ach", "cashapp", "amazon_pay"].map((w) => [
    `${w}_payments`,
    "active",
  ])
);
const price = {
  id: "price_1",
  lookup_key: spec.lookupKey,
  active: true,
  currency: "usd",
  unit_amount: spec.amount * 100,
  type: "recurring",
  recurring: { interval: "month", interval_count: 1 },
};
type Sent = {
  payment_method_types?: string[];
  custom_text?: { submit: { message: string } };
  subscription_data: { metadata: Record<string, string>; trial_period_days?: number };
};
const sent = () => m.create.mock.calls[0][0] as Sent;
beforeEach(() => vi.clearAllMocks());

it("the parent's checkout, on Stripe's own page", async () => {
  const open = {
    spec,
    userId: "someone",
    successUrl: "https://a.test",
    cancelUrl: "https://a.test",
  };
  await createCheckoutSession({ ...open, trialDays: 3 });
  expect(sent().custom_text?.submit.message).toContain(RULE);
  expect(sent().subscription_data.metadata.trial_rule).toBe("one-per-card");
  m.create.mockClear();
  await createCheckoutSession({ ...open, trialDays: 0 });
  expect(sent().custom_text?.submit.message).not.toContain(RULE);
  expect(sent().subscription_data.metadata).not.toHaveProperty("trial_rule");
});

it("the student's checkout, on our page", async () => {
  const open = { customerId: "cus_1", spec, userId: "someone", returnUrl: "https://a.test" };
  await createPlanPaySession({ ...open, trialDays: 3, tap: true });
  expect(sent().subscription_data).toMatchObject({
    trial_period_days: 3,
    metadata: { trial_rule: "one-per-card", planId: "pro" },
  });
  m.create.mockClear();
  await createPlanPaySession(open);
  expect(sent().subscription_data.metadata).not.toHaveProperty("trial_rule");
});

it("free days start with a card or Cash App, never with Link, on every checkout", async () => {
  const open = { customerId: "cus_1", spec, userId: "someone", returnUrl: "https://a.test" };
  const hidden = { wallet_options: { link: { display: "never" } } };
  await createPlanPaySession({ ...open, trialDays: 3 });
  expect(sent()).toMatchObject({ payment_method_types: ["card", "cashapp"], ...hidden });
  m.create.mockClear();
  await createPlanPaySession({ ...open, trialDays: 3, tap: true });
  expect(sent()).toMatchObject({ payment_method_types: ["card"], ...hidden });
  m.create.mockClear();
  const page = {
    spec,
    userId: "someone",
    successUrl: "https://a.test",
    cancelUrl: "https://a.test",
  };
  await createCheckoutSession({ ...page, trialDays: 3 });
  expect(sent()).toMatchObject({ payment_method_types: ["card", "cashapp"], ...hidden });
  // a plan paid from the first day keeps Link
  m.create.mockClear();
  await createCheckoutSession({ ...page, trialDays: 0 });
  expect(sent().payment_method_types).toEqual(["card", "link"]);
});
