import { beforeEach, describe, expect, it, vi } from "vitest";
import { STRIPE_PRICES } from "./prices";

const m = vi.hoisted(() => ({
  create: vi.fn(async (session: Record<string, unknown>) => ({ id: "cs_1", ...session })),
}));

vi.mock("stripe", () => ({
  default: class {
    static createFetchHttpClient = () => undefined;
    checkout = { sessions: { create: m.create } };
    prices = {
      list: async ({ lookup_keys: [key] }: { lookup_keys: string[] }) => {
        const spec = STRIPE_PRICES.find((p) => p.lookupKey === key)!;
        const months = spec.intervalMonths;
        const recurring = months
          ? { interval: "month", interval_count: months, usage_type: "licensed" }
          : null;
        const type = months ? "recurring" : "one_time";
        return {
          data: [
            {
              id: key,
              active: true,
              currency: "usd",
              unit_amount: spec.amount * 100,
              type,
              recurring,
            },
          ],
        };
      },
    };
    paymentMethodConfigurations = { list: async () => ({ data: [] }) };
    accounts = {
      retrieveCurrent: async () => ({
        capabilities: {
          klarna_payments: "active",
          affirm_payments: "active",
          us_bank_account_ach_payments: "active",
          cashapp_payments: "active",
          amazon_pay_payments: "active",
        },
      }),
    };
  },
}));

process.env.STRIPE_SECRET_KEY ??= "sk_test_ways";

it("a Private package carries the rule it was sold on, and Pro does not", async () => {
  for (const [planId, keeps] of [
    ["private-10", "95"],
    ["pro", undefined],
  ] as const) {
    m.create.mockClear();
    await waysOf(STRIPE_PRICES.find((p) => p.planId === planId)!);
    const { metadata } = m.create.mock.calls[0][0] as { metadata: Record<string, string> };
    expect(metadata.cancelKeeps).toBe(keeps);
  }
});

const waysOf = async (spec: unknown, trialDays?: number, tap = false) => {
  const { createPlanPaySession } = await import("./client");
  await createPlanPaySession({
    customerId: "cus_1",
    spec: spec as never,
    userId: "user_1",
    returnUrl: "https://example.test/back",
    trialDays,
    tap,
  });
  return m.create.mock.calls.at(-1)![0].payment_method_types as string[];
};

beforeEach(() => m.create.mockClear());

describe("the ways to pay on the plan's payment page", () => {
  const renewing = STRIPE_PRICES.find((p) => p.planId === "pro" && p.intervalMonths === 1);
  const once = STRIPE_PRICES.find((p) => p.intervalMonths === null && p.planId !== "cohort");

  it("offers Pro the card and the ways that settle at once", async () => {
    expect(await waysOf(renewing)).toEqual(["card", "klarna", "cashapp", "amazon_pay"]);
  });

  it("offers a Pro plan with free days the ways that can be kept on file", async () => {
    expect(await waysOf(renewing, 3)).toEqual(["card", "cashapp"]);
  });

  it("keeps the bank for a Private package", async () => {
    expect(await waysOf(once)).toEqual([
      "card",
      "us_bank_account",
      "klarna",
      "affirm",
      "cashapp",
      "amazon_pay",
    ]);
  });
});
