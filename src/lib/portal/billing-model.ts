/*
 * Karman's own billing page (founder, 2026-12-05), the rules that need no server: the reasons a
 * student can give for ending a plan, the inputs the actions accept, what the page shows, and the
 * day a plan ends. The server actions are billing-actions.ts. Every price comes from offer.ts
 * through prices.ts. Pure, safe on the client.
 *
 * Cancelling stops the next payment, the plan runs to the end of the time paid for (PLAN_RENEWAL in
 * offer.ts), and the student can keep it after all until then. Only a 12-month plan whose one payment
 * failed ends on the spot (yearPlanUnpaid): no time was paid for.
 */
import { z } from "zod";
import { findStripePrice, priceLabel, type BillingTerm } from "@/lib/integrations/stripe/prices";

/** The reasons, in the order shown. Proposed 2026-12-05; the founder approves the words. */
export const CANCEL_REASONS = [
  "test_done",
  "too_expensive",
  "not_using",
  "missing",
  "switched",
  "hard_to_use",
  "other",
] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];

/** Stripe keeps its own short list of reasons on the subscription; ours maps onto it. */
export const STRIPE_FEEDBACK = {
  test_done: "unused",
  too_expensive: "too_expensive",
  not_using: "unused",
  missing: "missing_features",
  switched: "switched_service",
  hard_to_use: "too_complex",
  other: "other",
} as const satisfies Record<CancelReason, string>;

export const NOTE_MAX = 500;

/** Every billing read and action may name a connected student (users.id): the paying parent acts
 *  from the parent portal. Without one it is the signed-in student's own plan. Who may act is the
 *  server's to decide (billing-payer.ts), never this field's. */
export const childField = { child: z.string().uuid().optional() };
export const childSchema = z.object(childField).strict();

/** What someone who does not pay for the plan is told: the student a parent pays for, and another
 *  connected parent. */
export const PARENT_PAYS = "Your parent pays for this plan. Ask them to change it.";
export const OTHER_PAYS = "Only the person who pays for this plan can change it.";

/** One reason, picked from the list, and an optional note. */
export const cancelInputSchema = z
  .object({
    reason: z.enum(CANCEL_REASONS),
    note: z
      .string()
      .trim()
      .max(NOTE_MAX)
      .optional()
      .transform((v) => (v ? v : undefined)),
    ...childField,
  })
  .strict();

/** A new length for Pro, from the next payment on. */
export const termInputSchema = z
  .object({ term: z.enum(["month", "quarter", "year"]), ...childField })
  .strict();

/** Whether this plan can go to another length: one with a payment to come, and nothing owed or ending. */
export const canChangeTerm = (v: BillingView): boolean =>
  v.payer &&
  !v.trouble &&
  !!v.renewsOn &&
  !v.cohortEndsOn &&
  !v.paidThrough &&
  (v.status === "active" || v.status === "trialing");

/** Stripe's id for a finished card set-up, handed back by the page after Stripe's own frame. */
export const cardSavedSchema = z
  .object({
    setupIntentId: z.string().regex(/^seti_[A-Za-z0-9]+$/),
    /** The open payment the page showed on its button ("Save and pay $X now"), to pay with it. */
    pay: z
      .object({
        invoiceId: z.string().regex(/^in_[A-Za-z0-9]+$/),
        cents: z.number().int().positive(),
      })
      .strict()
      .optional(),
    ...childField,
  })
  .strict();

export interface BillingCard {
  /** "visa", "mastercard", "amex"... as Stripe names it. */
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

export interface BillingReceipt {
  id: string;
  /** When it was paid. */
  at: string;
  cents: number;
  /** Stripe's receipt page for it, or its PDF. */
  url: string | null;
}

/** The student plan Stripe bills as a subscription: Pro, on any of its terms. Cohort, Private and
 *  the Pro a school or a tutor gives are bought once or given, so they never reach this
 *  page: they have no `subscriptions` row (a Cohort paid in instalments neither,
 *  subscription-row.ts), and the billing page reads only this one. */
export const RENEWING_PLAN_ID = "pro";
export type RenewingPlanId = typeof RENEWING_PLAN_ID;

export interface BillingView {
  planId: RenewingPlanId;
  term: BillingTerm;
  /** "$199 every 3 months", from offer.ts. Null for a price we no longer sell. */
  price: string | null;
  status: string;
  /** The length it goes to at the next payment, once its payer has chosen another. */
  nextTerm?: BillingTerm;
  /** The next payment, while the plan renews. */
  renewsOn: string | null;
  /** What that payment will be, in cents, beside a Cohort seat that ends the plan; on a canceled plan, what it would be
   *  if it is kept. */
  nextCents?: number;
  /** It is less than the price, because the seat ends the plan before the time it would pay for is over. */
  nextIsLast?: true;
  /** The last day of paid time, once the plan is set to end. */
  endsOn: string | null;
  /** A canceled plan that is kept again still ends on this day, when a waiting Cohort seat opens. */
  keptUntil?: string;
  /** 12 months beside a waiting Cohort seat: what becomes of a shorter length when the seat opens. */
  shorterEnds?: string;
  /** The day a waiting Cohort seat opens and ends this plan. It may still renew before then; its payer
   *  cannot keep it past that day. Absent for any other plan. */
  cohortEndsOn?: string;
  /** Pro from a school, a tutor or a code, which stays when this plan ends; `until` null when it has no end. */
  stays?: { from: "school" | "tutor" | "other"; until: string | null };
  /** The last day of a 12-month plan whose payment went through; null for any other. */
  paidThrough: string | null;
  card: BillingCard | null;
  receipts: BillingReceipt[];
  /** Stripe could not be read: the card and receipts are missing, not empty. */
  trouble: boolean;
  /** What is owed on a plan whose last payment failed, in cents; null when nothing is. */
  dueCents: number | null;
  /** Stripe's id for that open payment, sent back to pay exactly it. */
  dueInvoice: string | null;
  /** The signed-in account pays for this plan. Someone else's plan (a parent pays) shows only the
   *  plan and its dates: no price, card, receipts or changes. */
  payer: boolean;
}

export interface CancelState {
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  cancel_at: string | null;
  cohort_ends_at?: string | null;
}

type Held = { status: string; billing_term: string };

/** The 12-month plan once its one payment (PRO_TERMS in offer.ts) went through. */
export const yearPlanPaid = (row: Held): boolean =>
  row.billing_term === "year" && row.status === "active";

/** The 12-month plan whose one payment failed: Stripe keeps trying the card, and an end set for the close
 *  of the 12 months does not stop it. Canceling ends the plan and the payment at once (billing-stripe.ts). */
export const yearPlanUnpaid = (row: Held): boolean =>
  row.billing_term === "year" && row.status === "past_due";

/** The 12-month plan while its 12 months run, paid or not: it never renews, so its end is never a cancel
 *  to undo. In its free days it can be canceled and kept like any other. */
export const yearPlanRunning = (row: Held): boolean => yearPlanPaid(row) || yearPlanUnpaid(row);

/** The day a renewing plan stops, or null while it renews. Stripe's set time wins over the flag. */
export function endsAt(row: CancelState): string | null {
  if (row.status === "canceled") return row.current_period_end;
  if (row.cancel_at) return row.cancel_at;
  return row.cancel_at_period_end ? row.current_period_end : null;
}

/** "$199 every 3 months" for the plan and term, or null. */
export function planPrice(planId: string, term: string): string | null {
  const spec = findStripePrice(planId, term as BillingTerm);
  return spec ? priceLabel(spec) : null;
}

/** What the page shows, from the plan's state (Stripe's when it answered) and what Stripe said. */
export function billingView(
  row: CancelState & { plan_id: string; billing_term: string },
  stripeSide: {
    card: BillingCard | null;
    receipts: BillingReceipt[];
    trouble?: boolean;
    due?: { id: string; cents: number } | null;
    payer?: boolean;
    nextTerm?: BillingTerm | null;
    stays?: BillingView["stays"];
    nextCents?: number | null;
    nextIsLast?: boolean;
    keptUntil?: string | null;
    shorterEnds?: string | null;
  }
): BillingView {
  const ends = endsAt(row);
  const payer = stripeSide.payer ?? true;
  return {
    planId: row.plan_id as RenewingPlanId,
    term: row.billing_term as BillingTerm,
    price: payer ? planPrice(row.plan_id, row.billing_term) : null,
    status: row.status,
    ...(stripeSide.nextTerm && !ends ? { nextTerm: stripeSide.nextTerm } : {}),
    renewsOn: ends ? null : row.current_period_end,
    ...(stripeSide.nextCents ? { nextCents: stripeSide.nextCents } : {}),
    ...(stripeSide.nextIsLast ? { nextIsLast: true } : {}),
    endsOn: ends,
    ...(stripeSide.keptUntil && ends ? { keptUntil: stripeSide.keptUntil } : {}),
    ...(stripeSide.shorterEnds ? { shorterEnds: stripeSide.shorterEnds } : {}),
    ...(row.cohort_ends_at ? { cohortEndsOn: row.cohort_ends_at } : {}),
    ...(stripeSide.stays ? { stays: stripeSide.stays } : {}),
    paidThrough: yearPlanPaid(row) ? (ends ?? row.current_period_end) : null,
    card: stripeSide.card,
    receipts: stripeSide.receipts,
    trouble: stripeSide.trouble ?? false,
    dueCents: stripeSide.due?.cents ?? null,
    dueInvoice: stripeSide.due?.id ?? null,
    payer,
  };
}
