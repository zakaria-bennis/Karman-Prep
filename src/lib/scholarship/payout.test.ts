import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { centsToDollars, computePayoutSplit } from "./payout-split";
import {
  PayoutBlockedError,
  isStripeTestKey,
  refundsAre,
  runScholarshipRefund,
  type RefundClaim,
  type RefundProgress,
  type StripeLike,
} from "./payout";

describe("computePayoutSplit", () => {
  it("refunds $995 and pays a $505 bonus when the cohort was paid in full", () => {
    expect(
      computePayoutSplit({
        awardCents: 150000,
        cohortPriceCents: 99500,
        paidCents: 99500,
        refundedElsewhereCents: 0,
      })
    ).toEqual({ refundCents: 99500, bonusCents: 50500 });
  });

  it("never refunds more than is left and makes up the rest with the bonus", () => {
    expect(
      computePayoutSplit({
        awardCents: 150000,
        cohortPriceCents: 99500,
        paidCents: 99500,
        refundedElsewhereCents: 20000,
      })
    ).toEqual({ refundCents: 79500, bonusCents: 70500 });
    expect(
      computePayoutSplit({
        awardCents: 150000,
        cohortPriceCents: 99500,
        paidCents: 0,
        refundedElsewhereCents: 0,
      })
    ).toEqual({ refundCents: 0, bonusCents: 150000 });
  });

  it("rejects fractional or negative amounts", () => {
    expect(() =>
      computePayoutSplit({
        awardCents: 1.5,
        cohortPriceCents: 1,
        paidCents: 1,
        refundedElsewhereCents: 0,
      })
    ).toThrow();
    expect(() =>
      computePayoutSplit({
        awardCents: 1,
        cohortPriceCents: -1,
        paidCents: 1,
        refundedElsewhereCents: 0,
      })
    ).toThrow();
  });

  it("formats cents as dollars", () => {
    expect(centsToDollars(50500)).toBe("$505");
    expect(centsToDollars(150050)).toBe("$1,500.50");
  });
});

describe("whether a refund can be made here", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("always with a test key, and with a live one only once it is turned on", () => {
    expect(isStripeTestKey("sk_test_abc")).toBe(true);
    expect(isStripeTestKey("rk_test_abc")).toBe(true);
    expect(isStripeTestKey("sk_live_abc")).toBe(false);
    expect(isStripeTestKey(undefined)).toBe(false);
    vi.stubEnv("SCHOLARSHIP_REAL_REFUNDS", "");
    expect(refundsAre("sk_test_abc")).toBe("test");
    expect(refundsAre("sk_live_abc")).toBe("off");
    vi.stubEnv("SCHOLARSHIP_REAL_REFUNDS", "yes");
    expect(refundsAre("sk_live_abc")).toBe("off");
    vi.stubEnv("SCHOLARSHIP_REAL_REFUNDS", "on");
    expect(refundsAre("sk_live_abc")).toBe("real");
  });
});

// ------------------------------------------------------------
// A small in-memory Stripe: the payments, and the refunds of each.
// ------------------------------------------------------------

type Made = {
  id: string;
  payment_intent: string;
  amount: number;
  status: string;
  metadata: object;
};

function fakeStripe(
  paid: Record<string, number> = { pi_cohort1: 99500 },
  opts: { live?: boolean; metadata?: Record<string, string>; failOn?: string } = {}
) {
  const refunds: Made[] = [];
  const keys: (string | undefined)[] = [];
  const at = { failOn: opts.failOn };
  const stripe: StripeLike = {
    paymentIntents: {
      async retrieve(id) {
        const back = refunds
          .filter((r) => r.payment_intent === id)
          .reduce((n, r) => n + r.amount, 0);
        return {
          id,
          livemode: opts.live ?? false,
          status: "succeeded",
          amount_received: paid[id],
          metadata: opts.metadata ?? {},
          latest_charge: { amount_refunded: back },
        } as unknown as Stripe.PaymentIntent;
      },
    },
    refunds: {
      async list(params) {
        const data = refunds.filter((r) => r.payment_intent === params.payment_intent);
        return { data: data as unknown as Stripe.Refund[] };
      },
      async create(params, options) {
        if (at.failOn === params.payment_intent) throw new Error("no answer");
        keys.push(options?.idempotencyKey);
        const r = {
          id: `re_${refunds.length + 1}`,
          payment_intent: String(params.payment_intent),
          amount: params.amount!,
          status: "succeeded",
          metadata: params.metadata as object,
        };
        refunds.push(r);
        return r as unknown as Stripe.Refund;
      },
    },
  };
  return { stripe, refunds, keys, at };
}

const claim: RefundClaim = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "33333333-3333-4333-8333-333333333333",
  clerkId: "user_abc",
  stripePaymentIntentId: null,
};

describe("runScholarshipRefund", () => {
  const saved: RefundProgress[] = [];
  const args = {
    claim,
    shareCents: 150000,
    cohortPriceCents: 99500,
    save: async (p: RefundProgress) => void saved.push(p),
  };
  const inFull = { ...args, findPayments: async () => ["pi_cohort1"] };
  const IN_PARTS = { pi_deposit: 9500, pi_1: 30000, pi_2: 30000, pi_3: 30000 };
  const inParts = { ...args, findPayments: async () => Object.keys(IN_PARTS) };

  beforeEach(() => {
    saved.length = 0;
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_unit");
    vi.stubEnv("SCHOLARSHIP_REAL_REFUNDS", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("refunds $995 and leaves a $505 bonus for the bank transfer", async () => {
    const { stripe, refunds } = fakeStripe();
    expect(await runScholarshipRefund({ ...inFull, stripe })).toEqual({
      refundCents: 99500,
      bonusCents: 50500,
    });
    expect(refunds).toHaveLength(1);
    expect(Object.assign({}, ...saved)).toMatchObject({
      stripePaymentIntentId: "pi_cohort1",
      stripeLivemode: false,
      stripeRefundId: "re_1",
      refundAmountCents: 99500,
    });
  });

  it("refunds $750 and leaves no bonus for a two-way tie", async () => {
    const { stripe } = fakeStripe();
    expect(await runScholarshipRefund({ ...inFull, stripe, shareCents: 75000 })).toEqual({
      refundCents: 75000,
      bonusCents: 0,
    });
  });

  it("gives back every payment of a family that paid a deposit and the rest after it", async () => {
    const { stripe, refunds } = fakeStripe(IN_PARTS);
    expect(await runScholarshipRefund({ ...inParts, stripe })).toEqual({
      refundCents: 99500,
      bonusCents: 50500,
    });
    expect(refunds.map((r) => [r.payment_intent, r.amount])).toEqual(Object.entries(IN_PARTS));
    expect(saved.at(-1)).toMatchObject({ stripeRefundId: "re_1", refundAmountCents: 99500 });
  });

  it("stopped halfway, sends only what is missing when it is tried again", async () => {
    const fake = fakeStripe(IN_PARTS, { failOn: "pi_2" });
    await expect(runScholarshipRefund({ ...inParts, stripe: fake.stripe })).rejects.toThrow();
    expect(saved.at(-1)).toMatchObject({ refundAmountCents: 39500 });
    fake.at.failOn = undefined;
    const again = await runScholarshipRefund({ ...inParts, stripe: fake.stripe });
    expect(again).toEqual({ refundCents: 99500, bonusCents: 50500 });
    expect(fake.refunds.map((r) => r.amount)).toEqual([9500, 30000, 30000, 30000]);
    // and once all is sent, nothing more
    expect(await runScholarshipRefund({ ...inParts, stripe: fake.stripe })).toEqual(again);
    expect(fake.refunds).toHaveLength(4);
    expect(new Set(fake.keys).size).toBe(4);
  });

  it("never sends back again what was refunded for another reason", async () => {
    const { stripe, refunds } = fakeStripe();
    const other = { id: "re_0", payment_intent: "pi_cohort1", amount: 20000, metadata: {} };
    refunds.push({ ...other, status: "succeeded" });
    expect(await runScholarshipRefund({ ...inFull, stripe })).toEqual({
      refundCents: 79500,
      bonusCents: 70500,
    });
  });

  it("takes the payment the admin pasted when none is found, and asks for it when there is none", async () => {
    const none = { ...args, findPayments: async () => [] };
    await expect(runScholarshipRefund({ ...none, stripe: fakeStripe().stripe })).rejects.toThrow(
      "Paste the payment id"
    );
    const { stripe, refunds } = fakeStripe();
    await runScholarshipRefund({ ...none, stripe, paymentIntentOverride: "pi_cohort1" });
    expect(refunds).toHaveLength(1);
  });

  it("refuses another student's payment", async () => {
    for (const metadata of [{ user_id: "someone-else" }, { userId: "user_other" }] as Record<
      string,
      string
    >[]) {
      const { stripe, refunds } = fakeStripe(undefined, { metadata });
      await expect(runScholarshipRefund({ ...inFull, stripe })).rejects.toThrow(
        "different student"
      );
      expect(refunds).toHaveLength(0);
    }
  });

  it("moves no real money while it is switched off, and can once it is on", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_unit");
    const { stripe, refunds } = fakeStripe(undefined, { live: true });
    await expect(runScholarshipRefund({ ...inFull, stripe })).rejects.toThrow(PayoutBlockedError);
    expect(refunds).toHaveLength(0);
    vi.stubEnv("SCHOLARSHIP_REAL_REFUNDS", "on");
    await runScholarshipRefund({ ...inFull, stripe });
    expect(refunds).toHaveLength(1);
    expect(saved[0]).toMatchObject({ stripeLivemode: true });
  });
});
