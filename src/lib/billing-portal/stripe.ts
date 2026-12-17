import "server-only";
/*
 * Stripe customer portal links for families (parent portal) and schools (school portal).
 * Overnight builds run Stripe in test mode only. Development seeds carry placeholder
 * customer ids ("cus_dev_..."); outside production those are swapped for a real test-mode
 * customer the first time someone opens billing, so the portal genuinely opens.
 */
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";

export function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

export function stripeTestMode(): boolean {
  return (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_test_");
}

/** True for seed placeholders that Stripe has never heard of. */
export function isPlaceholderCustomer(id: string | null | undefined): boolean {
  return !id || id.startsWith("cus_dev");
}

/** Whether this environment may create test customers in place of placeholders. */
export function mayCreateTestCustomer(): boolean {
  return process.env.NODE_ENV !== "production" && stripeTestMode();
}

export async function createTestCustomer(input: {
  email: string | null;
  name: string;
  metadata: Record<string, string>;
}): Promise<string> {
  const customer = await stripe.customers.create({
    email: input.email ?? undefined,
    name: input.name,
    metadata: { ...input.metadata, karman_env: "overnight-test" },
  });
  return customer.id;
}

/**
 * Whether this account is the one that paid: the Stripe customer was made for this account, or
 * carries this account's email (a seat reserved by a parent is billed to the email they typed).
 * A linked parent who did not pay is not the customer (founder, 2026-11-30: payer only).
 */
export async function isPayer(
  customerId: string,
  account: { clerkId: string; email: string | null }
): Promise<boolean> {
  const customer = await stripe.customers.retrieve(customerId);
  if (customer.deleted) return false;
  if (customer.metadata?.userId === account.clerkId) return true;
  const billed = customer.email?.trim().toLowerCase();
  return !!billed && billed === account.email?.trim().toLowerCase();
}

let cachedConfiguration: string | null = null;
let cachedNoCancel: string | null = null;

/** The portal configuration a school's link (and any link that keeps "Cancel plan") uses: the
 *  account's default, else another active one, never Karman's own no-cancel setup (it would take
 *  the cancel button away; review of PR 406). Made once if none is left. Without one, a live
 *  account with no default configuration refuses the link. */
export async function portalConfiguration(): Promise<string> {
  if (cachedConfiguration) return cachedConfiguration;
  const existing = (
    await stripe.billingPortal.configurations
      .list({ active: true, limit: 100 })
      .autoPagingToArray({ limit: 500 })
  ).filter((c) => !c.metadata?.karman_portal);
  const found = existing.find((c) => c.is_default) ?? existing[0];
  if (found) {
    cachedConfiguration = found.id;
    return cachedConfiguration;
  }
  const created = await stripe.billingPortal.configurations.create({
    business_profile: { headline: "Karman billing" },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["email", "name", "address"] },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
    },
  } as Stripe.BillingPortal.ConfigurationCreateParams);
  cachedConfiguration = created.id;
  return created.id;
}

/** Marks the configuration that offers no "Cancel plan" (and no plan switch), in Stripe's notes. */
const NO_CANCEL = "no-cancel";

/** The portal configuration for a student's family: card, invoices and details only. A Practice or
 *  Pro plan is ended or changed on Karman's own billing page, which keeps the reason and says what
 *  happens; Stripe's page must never offer its own "Cancel plan" beside it (billing test,
 *  2026-12-17). Made once, in the mode of the key in use, and found again by its note. */
export async function noCancelConfiguration(): Promise<string> {
  if (cachedNoCancel) return cachedNoCancel;
  const existing = await stripe.billingPortal.configurations
    .list({ active: true, limit: 100 })
    .autoPagingToArray({ limit: 500 });
  const found = existing.find((c) => c.metadata?.karman_portal === NO_CANCEL);
  if (found) return (cachedNoCancel = found.id);
  const created = await stripe.billingPortal.configurations.create({
    business_profile: { headline: "Karman billing" },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["email", "name", "address"] },
      subscription_cancel: { enabled: false },
      subscription_update: { enabled: false },
    },
    metadata: { karman_portal: NO_CANCEL },
  });
  return (cachedNoCancel = created.id);
}

/** A one-time link into Stripe's customer portal that returns to `returnPath`. A family's link
 *  (`cancel: false`) offers no "Cancel plan"; a school's keeps it (its plan has no other page). */
export async function customerPortalUrl(
  customerId: string,
  returnPath: string,
  { cancel }: { cancel: boolean }
): Promise<string> {
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${appUrl()}${returnPath}`,
    configuration: cancel ? await portalConfiguration() : await noCancelConfiguration(),
  });
  return session.url;
}
