import type Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { payProRefund, quoteProRefund, type ProStripe } from "./refund";

/** Noon Central on a day, in Stripe's seconds. */
const at = (day: string) => Math.floor(new Date(`${day}T18:00:00Z`).getTime() / 1000);

interface FakeInvoice {
  id: string;
  paid: string;
  ends: string;
  cents: number;
  sub?: string;
}

/** A Stripe that holds invoices and remembers the refunds it is asked to make. */
function fake(
  invoices: FakeInvoice[],
  refunds: { pi: string; cents: number; claim?: string }[] = []
) {
  const made: { pi: string; cents: number; claim?: string; key?: string }[] = [];
  const all = () => [...refunds, ...made];
  const stripe: ProStripe = {
    invoices: {
      list: async (p) => ({
        data: invoices
          .filter((i) => (i.sub ?? "sub_1") === p.subscription)
          .map(
            (i) =>
              ({
                id: i.id,
                status: "paid",
                amount_paid: i.cents,
                created: at(i.paid),
                period_end: at(i.paid),
                status_transitions: { paid_at: at(i.paid) },
                lines: { data: [{ period: { start: at(i.paid), end: at(i.ends) } }] },
              }) as unknown as Stripe.Invoice
          ),
      }),
    },
    invoicePayments: {
      list: async (p) => ({
        data: [
          {
            status: "paid",
            amount_paid: invoices.find((i) => i.id === p.invoice)!.cents,
            payment: { type: "payment_intent", payment_intent: `pi_${p.invoice}` },
          } as unknown as Stripe.InvoicePayment,
        ],
      }),
    },
    refunds: {
      list: async (p) => ({
        data: all()
          .filter((r) => r.pi === p.payment_intent)
          .map(
            (r, n) =>
              ({
                id: `re_${r.pi}_${n}`,
                amount: r.cents,
                status: "succeeded",
                metadata: r.claim ? { pro_guarantee_claim: r.claim } : {},
              }) as unknown as Stripe.Refund
          ),
      }),
      create: async (p, o) => {
        made.push({
          pi: String(p.payment_intent),
          cents: p.amount ?? 0,
          claim: (p.metadata as Record<string, string> | undefined)?.pro_guarantee_claim,
          key: o?.idempotencyKey,
        });
        return { id: `re_new_${made.length}`, amount: p.amount } as unknown as Stripe.Refund;
      },
    },
  };
  return { stripe, made };
}

const window = {
  claimId: "claim-1",
  subscriptionIds: ["sub_1"],
  startDay: "2026-09-01",
  lastDay: "2026-11-29",
};

describe("the Pro refund, read from Stripe", () => {
  it("counts the monthly payments whose time touches the 90 days", async () => {
    const { stripe } = fake([
      { id: "in_jul", paid: "2026-07-15", ends: "2026-08-15", cents: 6900 },
      { id: "in_aug", paid: "2026-08-15", ends: "2026-09-15", cents: 6900 },
      { id: "in_sep", paid: "2026-09-15", ends: "2026-10-15", cents: 6900 },
      { id: "in_oct", paid: "2026-10-15", ends: "2026-11-15", cents: 6900 },
      { id: "in_dec", paid: "2026-12-15", ends: "2027-01-15", cents: 6900 },
    ]);
    const q = await quoteProRefund(stripe, window);
    // July ended before the start; December was paid after the last day
    expect(q.payments.map((p) => p.invoiceId)).toEqual(["in_oct", "in_sep", "in_aug"]);
    expect(q.cents).toBe(20700);
  });

  it("sends back every payment that covers the days, newest first, and no more", async () => {
    const { stripe, made } = fake([
      { id: "in_a", paid: "2026-08-31", ends: "2026-09-30", cents: 6900 },
      { id: "in_b", paid: "2026-09-30", ends: "2026-10-30", cents: 6900 },
      { id: "in_c", paid: "2026-10-30", ends: "2026-11-30", cents: 6900 },
      { id: "in_d", paid: "2026-11-29", ends: "2026-12-29", cents: 6900 },
    ]);
    const q = await quoteProRefund(stripe, window);
    expect(q.cents).toBe(27600);
    const done = await payProRefund(stripe, "claim-1", q);
    expect(done.cents).toBe(27600);
    expect(made.map((m) => m.pi)).toEqual(["pi_in_d", "pi_in_c", "pi_in_b", "pi_in_a"]);
    expect(made.every((m) => m.cents === 6900)).toBe(true);
    expect(
      made.every((m) => m.claim === "claim-1" && m.key?.startsWith("pro-guarantee:claim-1:"))
    ).toBe(true);
  });

  it("gives a three-month payer the one payment back", async () => {
    const { stripe } = fake([{ id: "in_q", paid: "2026-08-20", ends: "2026-11-20", cents: 14900 }]);
    expect((await quoteProRefund(stripe, window)).cents).toBe(14900);
  });

  it("leaves out money already sent back for another reason", async () => {
    const { stripe } = fake(
      [{ id: "in_a", paid: "2026-09-10", ends: "2026-10-10", cents: 6900 }],
      [{ pi: "pi_in_a", cents: 2000 }]
    );
    expect((await quoteProRefund(stripe, window)).cents).toBe(4900);
  });

  it("makes no second refund when pressed twice", async () => {
    const { stripe, made } = fake([
      { id: "in_a", paid: "2026-09-10", ends: "2026-10-10", cents: 6900 },
      { id: "in_b", paid: "2026-10-10", ends: "2026-11-10", cents: 6900 },
    ]);
    const first = await payProRefund(stripe, "claim-1", await quoteProRefund(stripe, window));
    expect(first.cents).toBe(13800);
    const again = await quoteProRefund(stripe, window);
    expect(again.cents).toBe(0);
    expect(again.doneCents).toBe(13800);
    const second = await payProRefund(stripe, "claim-1", again);
    expect(second.cents).toBe(13800);
    expect(made).toHaveLength(2);
  });

  it("reads nothing from a plan with no payment in the window", async () => {
    const { stripe } = fake([{ id: "in_x", paid: "2026-12-20", ends: "2027-01-20", cents: 6900 }]);
    const q = await quoteProRefund(stripe, window);
    expect(q.payments).toEqual([]);
    expect(q.cents).toBe(0);
  });
});
