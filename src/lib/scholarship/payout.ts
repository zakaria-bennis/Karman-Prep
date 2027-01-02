// ============================================================
// Scholarship refund through Stripe.
//
// 1. Find what the family paid for the cohort: one payment, or the
//    deposit and the payments after it (payments.ts).
// 2. Refund them: what the family paid, up to the claim's share.
// 3. Whatever is left of the share is the merit bonus. It is paid
//    by bank transfer, sent by hand, and an admin records the date
//    and reference (founder, 8 Nov). Nothing here moves that money.
//
// The refund is safe to retry: it first looks for its own earlier
// refunds in Stripe (tagged with the claim id) and sends only what
// is missing, and a Stripe idempotency key stops a double refund.
//
// Real money is refused until the founder turns it on
// (SCHOLARSHIP_REAL_REFUNDS, .env.example). Test keys always work.
// ============================================================

import type Stripe from "stripe";
import { computePayoutSplit, type Split } from "./payout-split";

export class PayoutBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayoutBlockedError";
  }
}

export function isStripeTestKey(key: string | undefined): boolean {
  return typeof key === "string" && /^(sk|rk)_test_/.test(key);
}

/** Whether this server may refund a scholarship: with a test key always, with a live one only once the founder
 *  has turned it on ("on", exactly). */
export const refundsAre = (key = process.env.STRIPE_SECRET_KEY): "test" | "real" | "off" =>
  isStripeTestKey(key)
    ? "test"
    : key && process.env.SCHOLARSHIP_REAL_REFUNDS === "on"
      ? "real"
      : "off";

/** On every refund made here. A Cohort refunded for the scholarship is not taken back (stripe-events.ts). */
export const SCHOLARSHIP_REFUND = "cohort_scholarship";
const sent = (r: Stripe.Refund) => r.status !== "failed" && r.status !== "canceled";
/** How much of these refunds is the scholarship. */
export const scholarshipPart = (refunds: readonly Stripe.Refund[]): number =>
  refunds
    .filter((r) => r.metadata?.kind === SCHOLARSHIP_REFUND && sent(r))
    .reduce((n, r) => n + r.amount, 0);

/** The slice of the Stripe SDK the refund uses (a fake in tests). */
export interface StripeLike {
  paymentIntents: {
    retrieve(
      id: string,
      params?: Stripe.PaymentIntentRetrieveParams
    ): Promise<Stripe.PaymentIntent>;
  };
  refunds: {
    list(params: Stripe.RefundListParams): Promise<{ data: Stripe.Refund[] }>;
    create(params: Stripe.RefundCreateParams, opts?: Stripe.RequestOptions): Promise<Stripe.Refund>;
  };
}

export interface RefundClaim {
  id: string;
  userId: string;
  clerkId: string;
  stripePaymentIntentId: string | null;
}

export interface RefundProgress {
  stripePaymentIntentId?: string;
  stripeLivemode?: boolean;
  stripeRefundId?: string;
  refundAmountCents?: number;
  refundedAt?: string;
}

export interface RefundArgs {
  stripe: StripeLike;
  claim: RefundClaim;
  /** The claim's share of the award ($1,500, or a tie's equal part). */
  shareCents: number;
  cohortPriceCents: number;
  /** Every payment made for the cohort (pi_…), oldest first. */
  findPayments: () => Promise<string[]>;
  /** A pi_… id the admin pasted, when the payment can't be found automatically. */
  paymentIntentOverride?: string | null;
  /** Persist progress after each step, so a retry resumes where it stopped. */
  save: (progress: RefundProgress) => Promise<void>;
  now?: () => Date;
}

interface Payment {
  id: string;
  live: boolean;
  received: number;
  /** Already refunded, for the scholarship or not. */
  back: number;
  /** This claim's own refunds of it, tried before. */
  ours: Stripe.Refund[];
}

async function readPayment(stripe: StripeLike, claim: RefundClaim, id: string): Promise<Payment> {
  const pi = await stripe.paymentIntents.retrieve(id, { expand: ["latest_charge"] });
  if (pi.status !== "succeeded") {
    throw new PayoutBlockedError("That payment didn't go through, so there is nothing to refund.");
  }
  const { user_id: account, userId: clerkId } = pi.metadata ?? {};
  if ((account && account !== claim.userId) || (clerkId && clerkId !== claim.clerkId)) {
    throw new PayoutBlockedError("That payment belongs to a different student.");
  }
  const charge = pi.latest_charge && typeof pi.latest_charge !== "string" ? pi.latest_charge : null;
  const { data } = await stripe.refunds.list({ payment_intent: pi.id, limit: 100 });
  return {
    id: pi.id,
    live: pi.livemode,
    received: pi.amount_received,
    back: charge?.amount_refunded ?? 0,
    ours: data.filter((r) => r.metadata?.scholarship_claim_id === claim.id),
  };
}

/** Refunds the cohort's payments and returns the split: the refund, and the bonus still due. */
export async function runScholarshipRefund(args: RefundArgs): Promise<Split> {
  const { stripe, claim, save } = args;
  const now = args.now ?? (() => new Date());
  if (refundsAre() === "off") {
    throw new PayoutBlockedError(
      "Scholarship refunds with real money are switched off until the founder turns them on."
    );
  }

  const found = args.paymentIntentOverride ? [] : await args.findPayments();
  const pasted = args.paymentIntentOverride ?? (found.length ? null : claim.stripePaymentIntentId);
  const ids = pasted ? [pasted] : found;
  if (!ids.length) {
    throw new PayoutBlockedError(
      "No cohort payment was found in Stripe for this student. Paste the payment id (it starts with pi_) and try again."
    );
  }
  const payments: Payment[] = [];
  for (const id of ids) payments.push(await readPayment(stripe, claim, id));
  await save({ stripePaymentIntentId: payments[0].id, stripeLivemode: payments[0].live });

  const total = (of: (p: Payment) => number) => payments.reduce((n, p) => n + of(p), 0);
  const oursOf = (p: Payment) => p.ours.filter(sent).reduce((n, r) => n + r.amount, 0);
  const before = total(oursOf);
  const split = computePayoutSplit({
    awardCents: args.shareCents,
    cohortPriceCents: args.cohortPriceCents,
    paidCents: total((p) => p.received),
    refundedElsewhereCents: Math.max(0, total((p) => p.back) - before),
  });

  let done = before;
  let first = payments.flatMap((p) => p.ours.filter(sent))[0]?.id;
  const keep = () =>
    save({ stripeRefundId: first, refundAmountCents: done, refundedAt: now().toISOString() });
  if (first) await keep();
  for (const p of payments) {
    const amount = Math.min(split.refundCents - done, p.received - p.back);
    if (amount <= 0) continue;
    const refund = await stripe.refunds.create(
      {
        payment_intent: p.id,
        amount,
        reason: "requested_by_customer",
        metadata: { kind: SCHOLARSHIP_REFUND, scholarship_claim_id: claim.id },
      },
      // one that failed may be tried again; the same try sent twice is one refund
      { idempotencyKey: `scholarship-refund-${claim.id}-${p.id}-${amount}-${p.ours.length}` }
    );
    first ??= refund.id;
    done += refund.amount;
    await keep();
  }
  return split;
}
