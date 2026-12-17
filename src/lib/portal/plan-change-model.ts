/*
 * Changing a renewing plan on Karman's own billing page (billing test, 2026-12-17), the parts that
 * need no server: what the actions accept and answer, and the rules that decide whether a change
 * may start. The actions are plan-change-actions.ts. Pure, safe on the client.
 *
 * Practice to Pro: the page shows what Stripe itself says is charged today for the rest of the
 * paid time (its own preview of the prorated amount, never our arithmetic), then Pro's price and
 * the day it is next taken. Pro opens only once Stripe says that payment is paid.
 * Pro to Practice: from the next payment. Nothing is charged or refunded now, Pro stays on until
 * then, and the switch can be undone until then.
 */
import { z } from "zod";
import type { BillingTerm } from "@/lib/integrations/stripe/prices";
import { childField, type RenewingPlanId } from "./billing-model";

/** How long a shown price may be paid: past this, the page asks Stripe again. */
export const QUOTE_FRESH_SECONDS = 30 * 60;

/** The upgrade the page showed, sent back to be paid exactly: Stripe's moment for the prorated
 *  amount, and the amount the student saw. */
export const upgradeInputSchema = z
  .object({
    at: z.number().int().positive(),
    todayCents: z.number().int().min(0),
    ...childField,
  })
  .strict();
export type UpgradeInput = z.infer<typeof upgradeInputSchema>;

/** What Stripe says the upgrade costs. */
export interface UpgradeQuote {
  /** Charged today, in cents, as Stripe's preview has it. */
  todayCents: number;
  /** Pro's price from then on, in cents, and how often. */
  priceCents: number;
  term: BillingTerm;
  /** The day Pro's price is next taken. */
  nextOn: string;
  /** Stripe's moment for the prorated amount (seconds), sent back with the upgrade. */
  at: number;
}

/** Why a plan cannot change now: it is set to end (keep it first), or a payment is owed (pay it
 *  first, with a new card). */
export type Blocked = "ending" | "owing";

/** The ways to pay that are taken at once, like a card: a card (Apple Pay and Google Pay are
 *  cards to Stripe) and Link, which pays by card. An upgrade is taken today and opens Pro only
 *  once paid, which a bank payment cannot do for days, so a plan paid from a bank account, or with
 *  no way to pay, moves to a card first (review of PR 406, 2026-12-17). */
const CARD_LIKE = new Set(["card", "link"]);

/** Whether an upgrade may be paid with the plan's way to pay (Stripe's type name, or null). */
/** What the page says for each, in one sentence. */
export const UPGRADE_BLOCK_WORDS = {
  bank: "Your plan is paid from a bank account, which takes days to clear. Change it to a card under Card, then upgrade.",
  nocard: "Your plan has no card. Add one under Card, then upgrade.",
} as const;

export function upgradeBlock(type: string | null): "bank" | "nocard" | null {
  if (!type) return "nocard";
  return CARD_LIKE.has(type) ? null : "bank";
}

/** Where a plan stands for changing it. */
export interface ChangeState {
  planId: RenewingPlanId;
  term: BillingTerm;
  blocked: Blocked | null;
  /** A switch to Practice set for this day (Pro until then), or null. */
  switchOn: string | null;
  /** An upgrade whose payment the bank wants approved: Stripe's page for it, or null. */
  approveUrl: string | null;
  /** An upgrade whose payment is still being processed: Pro opens once it clears. */
  waiting: boolean;
  /** Why Practice cannot move to Pro now ("bank", "nocard"), or null. */
  upgradeBlocked: "bank" | "nocard" | null;
}

/** How an upgrade ended. "paid": Pro is on. "confirm": the bank wants the payment approved on
 *  Stripe's page, and Pro opens once it is. "waiting": the payment is being processed, and Pro
 *  opens once it clears (never voided). "declined": nothing changed and nothing was charged.
 *  "changed": the price moved since it was shown (the new one comes with it). "unknown": Stripe did
 *  not answer clearly, so the page asks again rather than guess. */
export type UpgradeResult = "paid" | "confirm" | "waiting" | "declined" | "changed" | "unknown";

export interface UpgradeAnswer {
  ok: true;
  result: UpgradeResult;
  approveUrl: string | null;
  quote: UpgradeQuote | null;
}

/** Statuses that owe a payment: no change until it is paid. */
const OWING = new Set(["past_due", "unpaid", "incomplete"]);

/** Whether the plan may change now, from Stripe's own state. */
export function blockedBy(sub: {
  status: string;
  cancel_at_period_end?: boolean | null;
  cancel_at?: number | null;
}): Blocked | null {
  if (OWING.has(sub.status)) return "owing";
  if (sub.cancel_at_period_end || sub.cancel_at) return "ending";
  return null;
}

/** Whether a shown price may still be paid at `now` (seconds): taken in the last half hour and
 *  not in the future. */
export function quoteFresh(at: number, now: number): boolean {
  return at <= now + 5 && now - at <= QUOTE_FRESH_SECONDS;
}
