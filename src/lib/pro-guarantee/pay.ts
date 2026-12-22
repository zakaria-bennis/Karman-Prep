import "server-only";
/*
 * A Pro claim's refund, for the admin page and the decision: which Pro plans the student paid on,
 * what Stripe says was paid in the 90 days, and the refund itself (refund.ts holds the rules).
 */
import { stripe } from "@/lib/integrations/stripe/client";
import { PRO_GUARANTEE } from "@/lib/marketing/offer";
import { isDev } from "@/lib/portal/billing-stripe";
import { createAdminClient } from "@/lib/supabase/server";
import { payProRefund, quoteProRefund, type RefundDone, type RefundQuote } from "./refund";
import { windowOf } from "./rules";

/** What the admin is shown before approving. `null`: Stripe could not be read, or there is no real
 *  Stripe plan to read (a seeded test student), and the amount is entered by hand. */
export interface RefundForAdmin {
  /** Dollars a press of Refund sends back. */
  amount: number;
  /** The payments it comes from, newest first: the day paid, dollars paid, dollars coming back. */
  payments: { day: string; paid: number; back: number }[];
}

async function proSubscriptions(clerkId: string): Promise<string[]> {
  const { data } = await createAdminClient()
    .from("subscriptions")
    .select("stripe_subscription_id, stripe_customer_id")
    .eq("user_id", clerkId)
    .eq("plan_id", PRO_GUARANTEE.planId);
  return ((data ?? []) as { stripe_subscription_id: string; stripe_customer_id: string }[])
    .filter((r) => !isDev(r.stripe_subscription_id) && !isDev(r.stripe_customer_id))
    .map((r) => r.stripe_subscription_id);
}

async function quoteFor(claim: {
  id: string;
  studentClerkId: string;
  startDay: string;
}): Promise<RefundQuote | null> {
  const subscriptionIds = await proSubscriptions(claim.studentClerkId);
  if (!subscriptionIds.length || !claim.startDay) return null;
  return quoteProRefund(stripe, {
    claimId: claim.id,
    subscriptionIds,
    startDay: claim.startDay,
    lastDay: windowOf(claim.startDay).lastDay,
  });
}

/** The refund a waiting claim would get, for the admin page. Never throws. */
export async function refundForAdmin(claim: {
  id: string;
  studentClerkId: string;
  startDay: string;
}): Promise<RefundForAdmin | null> {
  try {
    const q = await quoteFor(claim);
    if (!q || q.cents + q.doneCents <= 0) return null;
    // the same walk payProRefund makes: newest first, until the figure is reached
    let left = q.cents;
    const payments = q.payments.map((p) => {
      const mine = p.mine.reduce((n, r) => n + r.cents, 0);
      const now = Math.min(left, Math.max(0, p.paidCents - p.refundedCents));
      left -= now;
      return { day: p.paidDay, paid: p.paidCents / 100, back: (mine + now) / 100 };
    });
    return { amount: (q.cents + q.doneCents) / 100, payments };
  } catch (e) {
    console.error("[pro-guarantee] Stripe quote failed:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * Pays a claim's refund through Stripe. Null when there is nothing in Stripe to refund; "changed"
 * when Stripe's figure is no longer the one the admin confirmed (a payment was refunded elsewhere
 * in the meantime), and then nothing is sent.
 */
export async function refundClaim(
  claim: { id: string; studentClerkId: string; startDay: string },
  confirmedCents: number
): Promise<RefundDone | "changed" | null> {
  const q = await quoteFor(claim);
  if (!q || q.cents + q.doneCents <= 0) return null;
  if (q.cents + q.doneCents !== confirmedCents) return "changed";
  return payProRefund(stripe, claim.id, q);
}
