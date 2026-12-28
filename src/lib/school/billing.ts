import "server-only";
/*
 * School renewal in Stripe (test mode tonight). The school's first year is free; "Set up
 * renewal" starts a yearly subscription at $8 per seated student whose trial ends on the
 * free-until date, so nothing is charged before then. Returning from Checkout, the session is
 * read back from Stripe and recorded on the school. Later changes go through Stripe's portal.
 */
import type Stripe from "stripe";
import { LIVE_SUBSCRIPTION_STATUSES } from "@/lib/billing/subscription-pick";
import { stripe } from "@/lib/integrations/stripe/client";
import {
  appUrl,
  createTestCustomer,
  customerPortalUrl,
  isPlaceholderCustomer,
  mayCreateTestCustomer,
} from "@/lib/billing-portal/stripe";
import { untypedAdmin } from "@/lib/school/db";
import type { SchoolContext } from "./access";
import { schoolStudentCount } from "./roster";
import { SCHOOL_PLAN } from "@/lib/marketing/offer";
import { trialEndFor } from "./terms";

async function schoolCustomer(ctx: SchoolContext): Promise<string> {
  if (ctx.school.stripeCustomerId && !isPlaceholderCustomer(ctx.school.stripeCustomerId)) {
    return ctx.school.stripeCustomerId;
  }
  if (ctx.school.stripeCustomerId && !mayCreateTestCustomer()) {
    throw new Error("This school's Stripe customer is a placeholder.");
  }
  const id = await createTestCustomer({
    email: ctx.viewer.email,
    name: ctx.school.name,
    metadata: { school_id: ctx.school.id },
  });
  const { error } = await untypedAdmin()
    .from("schools")
    .update({ stripe_customer_id: id, updated_at: new Date().toISOString() })
    .eq("id", ctx.school.id);
  if (error) throw error;
  return id;
}

/** A Stripe Checkout link that sets up the yearly renewal; null when the school has one running, so it
 *  is never billed twice. Asked of Stripe, which knows one just paid for before our record does. */
export async function renewalCheckoutUrl(ctx: SchoolContext): Promise<string | null> {
  const customer = await schoolCustomer(ctx);
  const { data: running } = await stripe.subscriptions.list({ customer, limit: 100 });
  if (
    running.some(
      (sub) =>
        sub.metadata?.school_id === ctx.school.id && LIVE_SUBSCRIPTION_STATUSES.has(sub.status)
    )
  )
    return null;
  const students = Math.max(1, await schoolStudentCount(ctx.school.id));
  const trialEnd = trialEndFor(ctx.school.freeUntil);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [
      {
        quantity: students,
        price_data: {
          currency: "usd",
          unit_amount: SCHOOL_PLAN.pricePerStudentPerYear * 100,
          recurring: { interval: "year" },
          product_data: { name: "Karman for schools, one student for one year" },
        },
      },
    ],
    subscription_data: {
      ...(trialEnd ? { trial_end: trialEnd } : {}),
      metadata: { school_id: ctx.school.id, plan_id: "school" },
    },
    metadata: { school_id: ctx.school.id, plan_id: "school" },
    success_url: `${appUrl()}/school/billing?renewal={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl()}/school/billing`,
  });
  if (!session.url) throw new Error("Stripe did not return a checkout link.");
  return session.url;
}

/** Records a finished renewal checkout. Returns false if the session is not this school's, or if the
 *  renewal it made has ended since (an old address opened again after it was canceled). */
export async function recordRenewal(
  ctx: SchoolContext,
  checkoutSessionId: string
): Promise<boolean> {
  const session = await stripe.checkout.sessions.retrieve(checkoutSessionId, {
    expand: ["subscription"],
  });
  if (session.metadata?.school_id !== ctx.school.id || session.status !== "complete") return false;
  const sub = session.subscription as Stripe.Subscription | null;
  if (!sub || !LIVE_SUBSCRIPTION_STATUSES.has(sub.status)) return false;
  const { error } = await untypedAdmin()
    .from("schools")
    .update({
      stripe_subscription_id: sub.id,
      // a school whose free year is over pays at once: its renewal is active, not waiting
      billing_status: sub.status === "trialing" ? "renewal_set" : sub.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", ctx.school.id);
  if (error) throw error;
  return true;
}

export async function schoolPortalUrl(ctx: SchoolContext): Promise<string> {
  return customerPortalUrl(await schoolCustomer(ctx), "/school/billing", { cancel: true });
}
