/*
 * The Pro guarantee's refund, read from Stripe and paid through Stripe (founder, 2026-12-19: no
 * typing of amounts; the admin approves and the rest is automatic).
 *
 * What comes back: the student's paid Pro invoices whose paid-for time touches the 90 days, newest
 * first, up to the cap in offer.ts (three months of Pro). Each refund is tagged with the claim, so
 * a second press finds the first one's refunds and makes no more.
 *
 * A payment refunded in full ends the Pro plan it paid for (billing/rules.ts, refundRule): money
 * back and the plan stops.
 */
import type Stripe from "stripe";
import { centralDay } from "@/lib/dates/test-day";

/** The slice of Stripe this uses (a fake in tests). */
export interface ProStripe {
  invoices: {
    list(p: Stripe.InvoiceListParams): Promise<{ data: Stripe.Invoice[] }>;
  };
  invoicePayments: {
    list(p: Stripe.InvoicePaymentListParams): Promise<{ data: Stripe.InvoicePayment[] }>;
  };
  refunds: {
    list(p: Stripe.RefundListParams): Promise<{ data: Stripe.Refund[] }>;
    create(p: Stripe.RefundCreateParams, o?: Stripe.RequestOptions): Promise<Stripe.Refund>;
  };
}

/** One Pro payment that counts. */
export interface ProPayment {
  invoiceId: string;
  paymentIntentId: string;
  paidDay: string;
  paidCents: number;
  /** Already sent back, for any reason. */
  refundedCents: number;
  /** Refunds this claim already made on it. */
  mine: { id: string; cents: number }[];
}

export interface RefundQuote {
  payments: ProPayment[];
  /** What pressing Refund sends back now, in cents. */
  cents: number;
  /** What this claim has already sent back, in cents. */
  doneCents: number;
}

const TAG = "pro_guarantee_claim";
const dayOf = (seconds: number) => centralDay(new Date(seconds * 1000));
const idOf = (v: string | { id?: string } | null | undefined) =>
  typeof v === "string" ? v : (v?.id ?? null);

/** Does this invoice pay for time inside the window? Paid on or before the last day, for a period
 *  that ends after the first. */
function touches(inv: Stripe.Invoice, startDay: string, lastDay: string): boolean {
  const ends = Math.max(inv.period_end ?? 0, ...(inv.lines?.data ?? []).map((l) => l.period.end));
  const paidAt = inv.status_transitions?.paid_at ?? inv.created;
  return dayOf(paidAt) <= lastDay && dayOf(ends) > startDay;
}

/** What Stripe says was paid for Pro in the window, and what a refund would send back. */
export async function quoteProRefund(
  stripe: ProStripe,
  input: {
    claimId: string;
    subscriptionIds: string[];
    startDay: string;
    lastDay: string;
    capCents: number;
  }
): Promise<RefundQuote> {
  const payments: ProPayment[] = [];
  for (const subscription of input.subscriptionIds) {
    const { data } = await stripe.invoices.list({ subscription, status: "paid", limit: 24 });
    for (const inv of data) {
      if (!inv.id || inv.amount_paid <= 0 || !touches(inv, input.startDay, input.lastDay)) continue;
      const paid = await stripe.invoicePayments.list({ invoice: inv.id, limit: 5 });
      for (const p of paid.data) {
        const pi = idOf(p.payment?.payment_intent);
        if (p.status !== "paid" || !pi) continue;
        const refunds = (await stripe.refunds.list({ payment_intent: pi, limit: 20 })).data.filter(
          (r) => r.status !== "failed" && r.status !== "canceled"
        );
        payments.push({
          invoiceId: inv.id,
          paymentIntentId: pi,
          paidDay: dayOf(inv.status_transitions?.paid_at ?? inv.created),
          paidCents: p.amount_paid ?? inv.amount_paid,
          refundedCents: refunds.reduce((n, r) => n + r.amount, 0),
          mine: refunds
            .filter((r) => r.metadata?.[TAG] === input.claimId)
            .map((r) => ({ id: r.id, cents: r.amount })),
        });
      }
    }
  }
  payments.sort((a, b) => (a.paidDay < b.paidDay ? 1 : -1));
  const doneCents = payments.reduce((n, p) => n + p.mine.reduce((m, r) => m + r.cents, 0), 0);
  const left = payments.reduce((n, p) => n + Math.max(0, p.paidCents - p.refundedCents), 0);
  return {
    payments,
    doneCents,
    cents: Math.max(0, Math.min(left, input.capCents - doneCents)),
  };
}

export interface RefundDone {
  cents: number;
  /** The Stripe refund ids, joined with a space. */
  reference: string;
}

/** Sends the quoted money back, newest payment first. Safe to press twice. */
export async function payProRefund(
  stripe: ProStripe,
  claimId: string,
  quote: RefundQuote
): Promise<RefundDone> {
  const ids = quote.payments.flatMap((p) => p.mine.map((r) => r.id));
  let toSend = quote.cents;
  let sent = quote.doneCents;
  for (const p of quote.payments) {
    if (toSend <= 0) break;
    const amount = Math.min(toSend, Math.max(0, p.paidCents - p.refundedCents));
    if (amount <= 0) continue;
    const refund = await stripe.refunds.create(
      {
        payment_intent: p.paymentIntentId,
        amount,
        reason: "requested_by_customer",
        metadata: { [TAG]: claimId },
      },
      { idempotencyKey: `pro-guarantee:${claimId}:${p.paymentIntentId}` }
    );
    ids.push(refund.id);
    toSend -= amount;
    sent += amount;
  }
  return { cents: sent, reference: ids.join(" ") };
}
