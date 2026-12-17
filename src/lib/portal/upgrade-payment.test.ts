// An upgrade the bank never approved (review of PR 406, 2026-12-17): once Stripe drops the pending
// swap, its open invoice is voided so it can never be paid later without Pro. A payment still being
// processed is never voided, a renewal is never touched, and the daily job finds what was missed.
import { beforeEach, describe, expect, it, vi } from "vitest";

const stripe = {
  invoices: { retrieve: vi.fn(), voidInvoice: vi.fn(), list: vi.fn() },
  invoicePayments: { list: vi.fn() },
  subscriptions: { retrieve: vi.fn() },
};
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe }));

const { isUnappliedUpgrade, paymentOf, sweepAbandonedUpgrades, voidAbandonedUpgrade } =
  await import("./upgrade-payment");

const NOW = 1_797_000_000;
const onPractice = {
  id: "sub_1",
  pending_update: null,
  items: { data: [{ price: { id: "price_practice" } }] },
};
const upgrade = (over: Record<string, unknown> = {}) => ({
  id: "in_up",
  status: "open",
  billing_reason: "subscription_update",
  parent: { subscription_details: { subscription: "sub_1" } },
  lines: {
    data: [
      { amount: -1500, pricing: { price_details: { price: "price_practice" } } },
      { amount: 3000, pricing: { price_details: { price: "price_pro" } } },
    ],
  },
  ...over,
});
const intent = (status: string | null) =>
  stripe.invoicePayments.list.mockResolvedValue({
    data: status ? [{ payment: { payment_intent: { status } } }] : [],
  });

beforeEach(() => {
  vi.clearAllMocks();
  stripe.invoices.voidInvoice.mockResolvedValue({});
});

describe("the payment's state", () => {
  it.each([
    ["requires_action", "confirm"],
    ["processing", "waiting"],
    ["requires_confirmation", "waiting"],
    [null, "waiting"],
    ["requires_payment_method", "declined"],
    ["canceled", "declined"],
  ])("%s reads as %s", async (status, state) => {
    intent(status);
    expect(await paymentOf("in_up")).toBe(state);
  });
});

describe("an abandoned upgrade", () => {
  it("is an open plan-change invoice charging for a price the plan does not bill", () => {
    const sub = onPractice as never;
    expect(isUnappliedUpgrade(upgrade() as never, sub)).toBe(true);
    expect(isUnappliedUpgrade(upgrade({ status: "paid" }) as never, sub)).toBe(false);
    expect(
      isUnappliedUpgrade(upgrade({ billing_reason: "subscription_cycle" }) as never, sub)
    ).toBe(false);
    // the swap happened (the plan bills Pro): not ours to void
    const onPro = { ...onPractice, items: { data: [{ price: { id: "price_pro" } }] } };
    expect(isUnappliedUpgrade(upgrade() as never, onPro as never)).toBe(false);
  });

  it("checks every item's price: a plan with several items never has a valid invoice voided", () => {
    const several = {
      ...onPractice,
      items: { data: [{ price: { id: "price_seat" } }, { price: { id: "price_pro" } }] },
    };
    expect(isUnappliedUpgrade(upgrade() as never, several as never)).toBe(false);
  });

  it("is voided once its swap is gone, also when the bank still waits for approval", async () => {
    intent("requires_action");
    expect(await voidAbandonedUpgrade(onPractice as never, upgrade() as never)).toBe(true);
    expect(stripe.invoices.voidInvoice).toHaveBeenCalledWith("in_up");
  });

  it("is left alone while its swap is still pending, or its payment is being processed", async () => {
    intent("requires_action");
    expect(
      await voidAbandonedUpgrade(
        { ...onPractice, pending_update: { expires_at: NOW } } as never,
        upgrade() as never
      )
    ).toBe(false);
    intent("processing");
    expect(await voidAbandonedUpgrade(onPractice as never, upgrade() as never)).toBe(false);
    expect(stripe.invoices.voidInvoice).not.toHaveBeenCalled();
  });

  it("the daily job voids only plan-change invoices older than a day whose swap never came", async () => {
    const renewal = upgrade({ id: "in_renew", billing_reason: "subscription_cycle" });
    stripe.invoices.list.mockReturnValue(
      (async function* () {
        yield upgrade();
        yield renewal;
      })()
    );
    stripe.subscriptions.retrieve.mockResolvedValue(onPractice);
    intent("requires_action");
    expect(await sweepAbandonedUpgrades(NOW)).toEqual(["in_up"]);
    expect(stripe.invoices.list).toHaveBeenCalledWith({
      status: "open",
      created: { lt: NOW - 86_400, gte: NOW - 60 * 86_400 },
      limit: 100,
    });
    expect(stripe.invoices.voidInvoice).toHaveBeenCalledTimes(1);
  });
});
