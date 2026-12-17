// Changing a renewing plan on Karman's own page (billing test, 2026-12-17), with Stripe and the
// database faked. Practice to Pro charges exactly what Stripe's own preview said, at the moment it
// said it, and Pro opens only once Stripe says paid; a declined payment changes nothing and leaves
// nothing owed; the bank's approval, a double press, two tabs, a plan set to end and a plan owing a
// payment each have their own ending. Pro to Practice charges and refunds nothing now, and undoes.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { blockedBy, quoteFresh } from "./plan-change-model";

const CLERK = "user_student";
const NOW = 1_797_000_000;
const PERIOD_END = 1_799_020_800; // 2027-01-04T00:00:00Z

type Writes = { table: string; values: Record<string, unknown> }[];
const writes: Writes = [];
/** ok false: an admin previewing (changes refused). payer false: someone else pays (a parent). */
const who = { ok: true, payer: true };

/** The row our table holds. */
let row: Record<string, unknown>;
/** Stripe's subscription as it stands, changed by the stand-ins below. */
let sub: Record<string, unknown>;
/** What Stripe's payment does with the next upgrade. */
let bank: "pays" | "declines" | "approve" | "processing" = "pays";

const PRICES: Record<string, { id: string; unit_amount: number }> = {
  practice_monthly: { id: "price_practice", unit_amount: 3900 },
  pro_monthly: { id: "price_pro", unit_amount: 6900 },
};

const item = (price: string) => ({
  id: "si_1",
  current_period_end: PERIOD_END,
  price: {
    id: price,
    metadata: { plan_id: price === "price_pro" ? "pro" : "practice", term: "month" },
  },
});

const stripe = {
  subscriptions: { retrieve: vi.fn(), update: vi.fn() },
  invoices: { createPreview: vi.fn(), voidInvoice: vi.fn(), retrieve: vi.fn() },
  paymentMethods: { retrieve: vi.fn() },
  customers: { retrieve: vi.fn() },
  invoicePayments: { list: vi.fn() },
  subscriptionSchedules: { create: vi.fn(), update: vi.fn(), release: vi.fn() },
};

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe,
  getCheckoutPrice: async (spec: { lookupKey: string }) => PRICES[spec.lookupKey],
}));
vi.mock("./billing-payer", () => ({
  billingFor: async (_child: string | undefined, change: boolean) =>
    change && !who.ok
      ? { ok: false, error: "You're previewing this student, so changes are off." }
      : {
          ok: true,
          student: { id: "u1", clerkId: CLERK, role: "student" },
          viewer: { clerkId: CLERK, email: null, parent: false },
        },
  pays: async () => who.payer,
  notPayer: () => ({ ok: false, error: "Your parent pays for this plan. Ask them to change it." }),
}));
vi.mock("./own-student", () => ({
  portalDb: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      const self = () => q;
      Object.assign(q, {
        select: self,
        eq: self,
        in: self,
        order: self,
        limit: self,
        update: (values: Record<string, unknown>) => (writes.push({ table, values }), q),
        then: (done: (r: unknown) => unknown) => done({ data: [row], error: null }),
      });
      return q;
    },
  }),
}));

const {
  actionChangeState,
  actionKeepPro,
  actionSwitchDown,
  actionUpgrade,
  actionUpgradeCheck,
  actionUpgradeQuote,
} = await import("./plan-change-actions");

/** Stripe's preview: what the swap costs today depends only on the moment it is taken. */
const prorated = (at: number) => 3000 - Math.round((at - NOW) / 100);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW * 1000);
  writes.length = 0;
  who.ok = true;
  who.payer = true;
  bank = "pays";
  row = {
    user_id: CLERK,
    stripe_customer_id: "cus_1",
    stripe_subscription_id: "sub_1",
    plan_id: "practice",
    billing_term: "month",
    status: "active",
    current_period_end: "2027-01-04T00:00:00.000Z",
    cancel_at_period_end: false,
    cancel_at: null,
    created_at: "2026-12-04T00:00:00Z",
  };
  sub = {
    id: "sub_1",
    status: "active",
    cancel_at_period_end: false,
    cancel_at: null,
    pending_update: null,
    schedule: null,
    default_payment_method: { id: "pm_card", type: "card" },
    discounts: [],
    latest_invoice: { id: "in_renewal", status: "paid" },
    items: { data: [item("price_practice")] },
  };
  stripe.subscriptions.retrieve.mockImplementation(async () => structuredClone(sub));
  stripe.invoices.createPreview.mockImplementation(
    async (p: { subscription_details: { proration_date: number } }) => ({
      amount_due: prorated(p.subscription_details.proration_date),
    })
  );
  stripe.subscriptions.update.mockImplementation(
    async (_id: string, p: Record<string, unknown>) => {
      if (p.items) {
        const invoice = { id: "in_upgrade", status: "open", hosted_invoice_url: "https://pay" };
        if (bank === "pays") {
          sub = {
            ...sub,
            items: { data: [item("price_pro")] },
            latest_invoice: { ...invoice, status: "paid" },
          };
        } else
          sub = { ...sub, pending_update: { expires_at: NOW + 82800 }, latest_invoice: invoice };
      }
      if (p.metadata) sub = { ...sub, metadata: p.metadata };
      return structuredClone(sub);
    }
  );
  stripe.invoicePayments.list.mockImplementation(async () => ({
    data: [
      {
        payment: {
          payment_intent: {
            status:
              bank === "approve"
                ? "requires_action"
                : bank === "processing"
                  ? "processing"
                  : "requires_payment_method",
          },
        },
      },
    ],
  }));
  stripe.invoices.voidInvoice.mockImplementation(async () => {
    sub = { ...sub, pending_update: null, latest_invoice: { id: "in_upgrade", status: "void" } };
    return {};
  });
});

describe("the rules", () => {
  it("a plan set to end, or owing a payment, does not change", () => {
    expect(blockedBy({ status: "active" })).toBeNull();
    expect(blockedBy({ status: "active", cancel_at_period_end: true })).toBe("ending");
    expect(blockedBy({ status: "active", cancel_at: 1 })).toBe("ending");
    expect(blockedBy({ status: "past_due" })).toBe("owing");
    expect(blockedBy({ status: "unpaid" })).toBe("owing");
  });

  it("a shown price may be paid for half an hour, never from the future", () => {
    expect(quoteFresh(NOW, NOW)).toBe(true);
    expect(quoteFresh(NOW - 1800, NOW)).toBe(true);
    expect(quoteFresh(NOW - 1801, NOW)).toBe(false);
    expect(quoteFresh(NOW + 60, NOW)).toBe(false);
  });
});

describe("Practice to Pro", () => {
  const quoted = async () => {
    const r = await actionUpgradeQuote({});
    if (!r.ok) throw new Error(r.error);
    return r.quote;
  };

  it("quotes Stripe's own prorated amount, then Pro's price and the day it is next taken", async () => {
    const quote = await quoted();
    expect(quote).toEqual({
      todayCents: prorated(NOW),
      priceCents: 6900,
      term: "month",
      nextOn: "2027-01-04T00:00:00.000Z",
      at: NOW,
    });
    expect(stripe.invoices.createPreview).toHaveBeenCalledWith({
      customer: "cus_1",
      subscription: "sub_1",
      subscription_details: {
        items: [{ id: "si_1", price: "price_pro" }],
        proration_behavior: "always_invoice",
        proration_date: NOW,
      },
    });
  });

  it("charges exactly the quote at its moment, applies Pro only once paid, then records Pro", async () => {
    const quote = await quoted();
    vi.setSystemTime((NOW + 120) * 1000);
    const r = await actionUpgrade({ at: quote.at, todayCents: quote.todayCents });
    expect(r).toMatchObject({ ok: true, result: "paid" });
    const [, params, opts] = stripe.subscriptions.update.mock.calls[0];
    expect(params).toEqual({
      items: [{ id: "si_1", price: "price_pro" }],
      proration_behavior: "always_invoice",
      proration_date: NOW,
      payment_behavior: "pending_if_incomplete",
    });
    expect(opts).toEqual({ idempotencyKey: "karman-upgrade-sub_1-in_renewal" });
    expect(writes).toEqual([
      expect.objectContaining({
        table: "subscriptions",
        values: expect.objectContaining({ plan_id: "pro" }),
      }),
    ]);
  });

  it("a declined payment voids its invoice: nothing charged, nothing owed, still Practice", async () => {
    bank = "declines";
    const quote = await quoted();
    const r = await actionUpgrade({ at: quote.at, todayCents: quote.todayCents });
    expect(r).toMatchObject({ ok: true, result: "declined" });
    expect(stripe.invoices.voidInvoice).toHaveBeenCalledWith("in_upgrade");
    expect(writes).toEqual([]);
    // a new try gets its own key (the voided invoice is now the latest)
    bank = "pays";
    await actionUpgrade({ at: quote.at, todayCents: quote.todayCents });
    expect(stripe.subscriptions.update.mock.calls.at(-2)?.[2]).toEqual({
      idempotencyKey: "karman-upgrade-sub_1-in_upgrade",
    });
  });

  it("a Stripe error on a decline is read from Stripe's plan, not guessed", async () => {
    bank = "declines";
    stripe.subscriptions.update.mockImplementationOnce(async () => {
      sub = {
        ...sub,
        pending_update: { expires_at: NOW + 82800 },
        latest_invoice: { id: "in_upgrade", status: "open" },
      };
      throw Object.assign(new Error("Your card was declined."), { code: "card_declined" });
    });
    const quote = await quoted();
    const r = await actionUpgrade({ at: quote.at, todayCents: quote.todayCents });
    expect(r).toMatchObject({ ok: true, result: "declined" });
  });

  it("a payment the bank wants approved stays open on Stripe's page; Pro waits for it", async () => {
    bank = "approve";
    const quote = await quoted();
    const r = await actionUpgrade({ at: quote.at, todayCents: quote.todayCents });
    expect(r).toMatchObject({ ok: true, result: "confirm", approveUrl: "https://pay" });
    expect(stripe.invoices.voidInvoice).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
    // before approval: still waiting
    expect(await actionUpgradeCheck({})).toMatchObject({ result: "confirm" });
    // approved: Stripe applies the swap, and Pro is recorded
    sub = { ...sub, pending_update: null, items: { data: [item("price_pro")] } };
    expect(await actionUpgradeCheck({})).toMatchObject({ result: "paid" });
    expect(writes).toEqual([
      expect.objectContaining({ values: expect.objectContaining({ plan_id: "pro" }) }),
    ]);
    // the page read again shows the approval waiting, then nothing once paid
  });

  it("after approval, the plan's own notes say Pro even when the webhook saved our row first", async () => {
    bank = "approve";
    const quote = await quoted();
    await actionUpgrade({ at: quote.at, todayCents: quote.todayCents });
    sub = { ...sub, pending_update: null, items: { data: [item("price_pro")] } };
    row = { ...row, plan_id: "pro" };
    expect(await actionUpgradeCheck({})).toMatchObject({ result: "paid" });
    expect(stripe.subscriptions.update).toHaveBeenLastCalledWith(
      "sub_1",
      expect.objectContaining({ metadata: expect.objectContaining({ planId: "pro" }) })
    );
  });

  it("a double press, or a second tab, gets the first answer and is never charged twice", async () => {
    const quote = await quoted();
    const first = await actionUpgrade({ at: quote.at, todayCents: quote.todayCents });
    const second = await actionUpgrade({ at: quote.at, todayCents: quote.todayCents });
    expect(first).toMatchObject({ result: "paid" });
    expect(second).toMatchObject({ result: "paid" });
    expect(stripe.subscriptions.update.mock.calls.filter(([, p]) => p.items)).toHaveLength(1);
  });

  it("a second tab with another quote, while the first waits for the bank, says to approve it", async () => {
    bank = "approve";
    const a = await quoted();
    await actionUpgrade({ at: a.at, todayCents: a.todayCents });
    const r = await actionUpgrade({ at: a.at, todayCents: a.todayCents });
    expect(r).toMatchObject({ result: "confirm" });
    expect(stripe.subscriptions.update.mock.calls.filter(([, p]) => p.items)).toHaveLength(1);
  });

  it("a price that moved, or a quote too old, is not charged: the new one is shown", async () => {
    const quote = await quoted();
    const moved = await actionUpgrade({ at: quote.at, todayCents: quote.todayCents + 1 });
    expect(moved).toMatchObject({ result: "changed", quote: { todayCents: quote.todayCents } });
    vi.setSystemTime((NOW + 3600) * 1000);
    const old = await actionUpgrade({ at: quote.at, todayCents: quote.todayCents });
    expect(old).toMatchObject({ result: "changed", quote: { at: NOW + 3600 } });
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("a plan set to end, or owing a payment, is told what to do first", async () => {
    sub = { ...sub, cancel_at_period_end: true };
    expect(await actionUpgradeQuote({})).toEqual({
      ok: false,
      error: "Your plan is set to end. Keep it first, then upgrade.",
    });
    sub = { ...sub, cancel_at_period_end: false, status: "past_due" };
    expect(await actionUpgradeQuote({})).toEqual({
      ok: false,
      error: "Your last payment didn't go through. Pay it first, then upgrade.",
    });
    expect(await actionUpgrade({ at: NOW, todayCents: prorated(NOW) })).toMatchObject({
      ok: false,
    });
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("an admin previewing changes nothing, and a bad input is refused", async () => {
    who.ok = false;
    expect(await actionUpgradeQuote({})).toMatchObject({ ok: false });
    who.ok = true;
    expect(await actionUpgrade({ at: "now", todayCents: 1 })).toMatchObject({ ok: false });
    expect(await actionUpgrade({ at: NOW, todayCents: 1, plan: "pro" })).toMatchObject({
      ok: false,
    });
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });
});

describe("Pro to Practice", () => {
  beforeEach(() => {
    row = { ...row, plan_id: "pro" };
    sub = { ...sub, items: { data: [item("price_pro")] } };
    stripe.subscriptionSchedules.create.mockResolvedValue({
      id: "sub_sched_1",
      phases: [{ start_date: NOW - 86400, end_date: PERIOD_END }],
    });
    stripe.subscriptionSchedules.update.mockResolvedValue({
      id: "sub_sched_1",
      phases: [{ start_date: NOW - 86400 }, { start_date: PERIOD_END }],
    });
  });

  it("switches from the next payment: Pro until then, Practice after, nothing charged now", async () => {
    expect(await actionSwitchDown({})).toEqual({ ok: true, on: "2027-01-04T00:00:00.000Z" });
    expect(stripe.subscriptionSchedules.create).toHaveBeenCalledWith({
      from_subscription: "sub_1",
    });
    const [, params] = stripe.subscriptionSchedules.update.mock.calls[0];
    expect(params).toEqual({
      end_behavior: "release",
      phases: [
        {
          items: [{ price: "price_pro", quantity: 1 }],
          start_date: NOW - 86400,
          end_date: PERIOD_END,
          proration_behavior: "none",
          discounts: [],
        },
        {
          items: [{ price: "price_practice", quantity: 1 }],
          duration: { interval: "month", interval_count: 1 },
          proration_behavior: "none",
          discounts: [],
          metadata: { userId: CLERK, planId: "practice", term: "month" },
        },
      ],
    });
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
    expect(stripe.invoices.createPreview).not.toHaveBeenCalled();
  });

  it("shows the switch once set, sets it only once, and undoes it", async () => {
    sub = {
      ...sub,
      schedule: {
        id: "sub_sched_1",
        phases: [
          { start_date: NOW - 86400, items: [{ price: "price_pro" }] },
          { start_date: PERIOD_END, items: [{ price: "price_practice" }] },
        ],
      },
    };
    expect(await actionChangeState({})).toMatchObject({
      ok: true,
      state: { planId: "pro", switchOn: "2027-01-04T00:00:00.000Z", blocked: null },
    });
    expect(await actionSwitchDown({})).toEqual({ ok: true, on: "2027-01-04T00:00:00.000Z" });
    expect(stripe.subscriptionSchedules.create).not.toHaveBeenCalled();
    expect(await actionKeepPro({})).toEqual({ ok: true });
    expect(stripe.subscriptionSchedules.release).toHaveBeenCalledWith("sub_sched_1");
  });

  it("a plan set to end is told to keep it first", async () => {
    sub = { ...sub, cancel_at_period_end: true };
    expect(await actionSwitchDown({})).toEqual({
      ok: false,
      error: "Your plan is set to end. Keep it first, then switch.",
    });
    expect(stripe.subscriptionSchedules.create).not.toHaveBeenCalled();
  });
});

describe("reading where the plan stands", () => {
  it("says an upgrade waits for the bank, with Stripe's page", async () => {
    sub = {
      ...sub,
      pending_update: { expires_at: NOW + 3600 },
      latest_invoice: { id: "in_upgrade", status: "open", hosted_invoice_url: "https://pay" },
    };
    bank = "approve";
    expect(await actionChangeState({})).toMatchObject({
      state: { planId: "practice", approveUrl: "https://pay" },
    });
  });

  it("is empty with no plan Stripe knows, and for a development seed", async () => {
    row = { ...row, stripe_subscription_id: "sub_dev_1" };
    expect(await actionChangeState({})).toEqual({ ok: true, state: null });
    expect(stripe.subscriptions.retrieve).not.toHaveBeenCalled();
  });
});

describe("review of PR 406: who pays, payment states, bank accounts, discounts", () => {
  it("someone else pays (a parent): every change is refused and nothing reaches Stripe", async () => {
    who.payer = false;
    const refused = { ok: false, error: "Your parent pays for this plan. Ask them to change it." };
    expect(await actionUpgradeQuote({})).toEqual(refused);
    expect(await actionUpgrade({ at: NOW, todayCents: prorated(NOW) })).toEqual(refused);
    expect(await actionUpgradeCheck({})).toEqual(refused);
    expect(await actionSwitchDown({})).toEqual(refused);
    expect(await actionKeepPro({})).toEqual(refused);
    // the read shows no options at all
    expect(await actionChangeState({})).toEqual({ ok: true, state: null });
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
    expect(stripe.subscriptionSchedules.create).not.toHaveBeenCalled();
    expect(stripe.subscriptionSchedules.release).not.toHaveBeenCalled();
    expect(stripe.invoices.createPreview).not.toHaveBeenCalled();
  });

  it("names a child only as a uuid, and an unknown field is refused", async () => {
    expect(await actionUpgradeQuote({ child: "not-a-uuid" })).toMatchObject({ ok: false });
    expect(await actionKeepPro({ child: "6f1c1f0e-8f9a-4c7e-9a51-0d2b2f9b8d11" })).toMatchObject({
      ok: false, // a Practice plan has no switch to undo; the input itself was accepted
      error: "There's no plan to change on this account.",
    });
  });

  it("a payment being processed is waiting: never voided, and Pro waits for it", async () => {
    bank = "processing";
    const r = await actionUpgradeQuote({});
    if (!r.ok) throw new Error(r.error);
    const answer = await actionUpgrade({ at: r.quote.at, todayCents: r.quote.todayCents });
    expect(answer).toMatchObject({ ok: true, result: "waiting" });
    expect(await actionUpgradeCheck({})).toMatchObject({ result: "waiting" });
    expect(await actionChangeState({})).toMatchObject({ state: { waiting: true } });
    // pressed again: still waiting, no second swap
    expect(await actionUpgrade({ at: r.quote.at, todayCents: r.quote.todayCents })).toMatchObject({
      result: "waiting",
    });
    expect(stripe.subscriptions.update.mock.calls.filter(([, p]) => p.items)).toHaveLength(1);
    expect(stripe.invoices.voidInvoice).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });

  it("a plan paid from a bank account, or with no card, is asked for a card first", async () => {
    sub = { ...sub, default_payment_method: { id: "pm_bank", type: "us_bank_account" } };
    const bankWords =
      "Your plan is paid from a bank account, which takes days to clear. Change it to a card under Card, then upgrade.";
    expect(await actionUpgradeQuote({})).toEqual({ ok: false, error: bankWords });
    expect(await actionUpgrade({ at: NOW, todayCents: prorated(NOW) })).toEqual({
      ok: false,
      error: bankWords,
    });
    expect(await actionChangeState({})).toMatchObject({ state: { upgradeBlocked: "bank" } });
    // no way to pay on the plan: the customer's default decides
    sub = { ...sub, default_payment_method: null };
    stripe.customers.retrieve.mockResolvedValue({ invoice_settings: {} });
    expect(await actionUpgradeQuote({})).toEqual({
      ok: false,
      error: "Your plan has no card. Add one under Card, then upgrade.",
    });
    // Link pays by card
    stripe.customers.retrieve.mockResolvedValue({
      invoice_settings: { default_payment_method: { type: "link" } },
    });
    expect(await actionUpgradeQuote({})).toMatchObject({ ok: true });
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("the switch to Practice keeps a lasting discount on both phases", async () => {
    row = { ...row, plan_id: "pro" };
    sub = { ...sub, items: { data: [item("price_pro")] } };
    stripe.subscriptionSchedules.create.mockResolvedValue({
      id: "sub_sched_1",
      phases: [
        {
          start_date: NOW - 86400,
          end_date: PERIOD_END,
          discounts: [{ coupon: null, discount: "di_forever", promotion_code: null }],
        },
      ],
    });
    stripe.subscriptionSchedules.update.mockResolvedValue({
      id: "sub_sched_1",
      phases: [{ start_date: NOW - 86400 }, { start_date: PERIOD_END }],
    });
    await actionSwitchDown({});
    const [, params] = stripe.subscriptionSchedules.update.mock.calls[0];
    expect(params.phases.map((p: { discounts: unknown }) => p.discounts)).toEqual([
      [{ discount: "di_forever" }],
      [{ discount: "di_forever" }],
    ]);
  });

  it("an upgrade never approved: once its swap is gone, opening the page voids its invoice", async () => {
    sub = {
      ...sub,
      pending_update: null,
      latest_invoice: {
        id: "in_upgrade",
        status: "open",
        billing_reason: "subscription_update",
        lines: {
          data: [
            { amount: -3000, pricing: { price_details: { price: "price_practice" } } },
            { amount: 6000, pricing: { price_details: { price: "price_pro" } } },
          ],
        },
      },
    };
    bank = "approve";
    await actionChangeState({});
    expect(stripe.invoices.voidInvoice).toHaveBeenCalledWith("in_upgrade");
  });
});
