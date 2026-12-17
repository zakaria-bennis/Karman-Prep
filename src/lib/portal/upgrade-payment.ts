/*
 * The payment of a Practice to Pro upgrade (plan-change-actions.ts), read from Stripe and never
 * guessed, and what becomes of it when it is never paid (review of PR 406, 2026-12-17).
 *
 * An upgrade is a swap Stripe holds as pending until its invoice is paid
 * (payment_behavior "pending_if_incomplete"). Its payment is:
 *   confirm    the bank wants the cardholder to approve it (3D Secure)
 *   waiting    being processed, or not tried yet: Pro opens once it clears; never voided
 *   declined   the bank said no (requires_payment_method) or it was canceled: voided at once
 * A swap the bank's approval never came for expires after about a day, but Stripe leaves its
 * invoice open, so it could still be paid later and give nothing. Once the swap is gone that
 * invoice is voided: by the webhook (customer.subscription.pending_update_expired), when the
 * student opens the page again, and by the daily job (api/cron/void-abandoned-upgrades) for
 * whatever the other two missed. Server only.
 */
import "server-only";
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";

export type UpgradePayment = "confirm" | "waiting" | "declined";

const DECLINED = new Set<string>(["requires_payment_method", "canceled"]);
const DAY = 86_400;

/** The status of an invoice's newest payment attempt, or null when none was made. */
async function intentStatus(invoiceId: string): Promise<string | null> {
  const payments = await stripe.invoicePayments.list({
    invoice: invoiceId,
    expand: ["data.payment.payment_intent"],
  });
  const intent = payments.data
    .map((p) => p.payment?.payment_intent)
    .find((pi): pi is Stripe.PaymentIntent => !!pi && typeof pi !== "string");
  return intent?.status ?? null;
}

/** Where an open invoice's payment stands. */
export async function paymentOf(invoiceId: string): Promise<UpgradePayment> {
  const status = await intentStatus(invoiceId);
  if (status === "requires_action") return "confirm";
  if (status && DECLINED.has(status)) return "declined";
  return "waiting";
}

const priceOfLine = (line: Stripe.InvoiceLineItem): string | null => {
  const p = line.pricing?.price_details?.price;
  return typeof p === "string" ? p : (p?.id ?? null);
};

/** Whether an open invoice is an upgrade whose swap never happened: it was made by a plan change,
 *  and what it charges for is a price the plan does not bill. */
export function isUnappliedUpgrade(invoice: Stripe.Invoice, sub: Stripe.Subscription): boolean {
  if (invoice.status !== "open" || invoice.billing_reason !== "subscription_update") return false;
  // every price the plan bills (a school's plan can have several items), so a line for any of them
  // is a change that happened and is never voided
  const billed = new Set(
    (sub.items?.data ?? []).map((i) => i.price?.id).filter((id): id is string => !!id)
  );
  const charged = invoice.lines?.data?.filter((l) => l.amount > 0).map(priceOfLine) ?? [];
  return billed.size > 0 && charged.length > 0 && charged.every((p) => !!p && !billed.has(p));
}

/** Voids the open invoice of an upgrade whose swap is gone (expired or dropped), so it can never be
 *  paid later without Pro. A payment still being processed, or approved, is left alone. True when
 *  an invoice was voided. */
export async function voidAbandonedUpgrade(
  sub: Stripe.Subscription,
  open?: Stripe.Invoice
): Promise<boolean> {
  if (sub.pending_update) return false;
  const latest = open ?? sub.latest_invoice;
  const invoice =
    typeof latest === "string" ? await stripe.invoices.retrieve(latest) : (latest ?? null);
  if (!invoice?.id || !isUnappliedUpgrade(invoice, sub)) return false;
  // a payment being processed may still clear: never voided under it. One waiting for the bank's
  // approval is voided, since the swap it would pay for is gone
  const status = await intentStatus(invoice.id);
  if (status === "processing" || status === "succeeded") return false;
  await stripe.invoices.voidInvoice(invoice.id);
  console.log(`[upgrade] voided abandoned upgrade invoice ${invoice.id} on ${sub.id}`);
  return true;
}

/** The daily job: every open plan-change invoice older than a day (a swap lasts about 23 hours)
 *  whose swap never happened is voided. Returns the invoices voided. */
export async function sweepAbandonedUpgrades(now = Math.floor(Date.now() / 1000)) {
  const voided: string[] = [];
  for await (const invoice of stripe.invoices.list({
    status: "open",
    created: { lt: now - DAY, gte: now - 60 * DAY },
    limit: 100,
  })) {
    if (invoice.billing_reason !== "subscription_update") continue;
    const id = invoice.parent?.subscription_details?.subscription;
    const subId = typeof id === "string" ? id : id?.id;
    if (!subId) continue;
    try {
      const sub = await stripe.subscriptions.retrieve(subId);
      if (await voidAbandonedUpgrade(sub, invoice)) voided.push(invoice.id ?? "");
    } catch (e) {
      console.error(`[upgrade] sweep failed on ${invoice.id}:`, e instanceof Error ? e.message : e);
    }
  }
  return voided;
}
