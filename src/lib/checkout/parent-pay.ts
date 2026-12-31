import "server-only";
/*
 * A parent pays for their student's Pro from the student's link (/join/pay/<token>, pay-link.ts), signed
 * out, on a phone. An account comes before any payment (founder, 2026-11-25), and it does: the student's.
 * The plan lands there, exactly as if the student had paid (the same metadata, so the same webhook), and
 * the card is the parent's alone, on a Stripe customer of their own. Stripe's page asks for their email;
 * a parent account made with that email later opens their card and invoices (isPayer).
 */
import { getPlan } from "@/lib/plans";
import type { PlanId } from "@/lib/plans/catalog";
import { proFreeDays } from "@/lib/plans/plan-data";
import { offersPro, type Giver } from "@/lib/portal/locks";
import { createAdminClient } from "@/lib/supabase/server";
import { hiddenFromParents } from "@/lib/school/offers";
import { PRO_PLAN, type ProTerm } from "@/lib/marketing/offer";
import { customerPortalUrl, isPlaceholderCustomer } from "@/lib/billing-portal/stripe";
import { createCheckoutSession, stripe } from "@/lib/integrations/stripe/client";
import { findStripePrice } from "@/lib/integrations/stripe/prices";
import { trackServer } from "@/lib/analytics/server";
import { proBesideSeatLine } from "./deposit-line";
import { confirmPlanPaid } from "./plan-pay";
import { payPath, payToken, readPayToken } from "./pay-link";

/** A subscription in one of these states is still the student's plan: a second would bill twice. */
const LIVE = new Set(["active", "trialing", "past_due", "paused", "incomplete"]);

export interface PayStudent {
  id: string;
  clerkId: string;
  firstName: string;
  /** Pro can be paid for now; else they already have a plan with all of it. */
  open: boolean;
  /** Who gives them Karman, so nothing is sold for them (school/offers.ts); null for the usual offer. "unread" when it
   *  could not be read. */
  giver: Giver | null | "unread";
  /** Free days before the first payment: only on a student's first plan (proFreeDays). */
  trialDays: number;
}

/** The student the link names and what may be offered for them. Null when the link is not one of ours or
 *  the account is gone; a read that fails throws. */
export async function payStudent(token: string): Promise<PayStudent | null> {
  const id = readPayToken(token, process.env.CRON_SECRET);
  if (!id) return null;
  const db = createAdminClient();
  const { data: user, error } = await db
    .from("users")
    .select("id, clerk_id, first_name, role")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!user?.clerk_id || user.role !== "student") return null;
  const [plan, { data: subs, error: subsError }, giver] = await Promise.all([
    getPlan(user.clerk_id),
    db.from("subscriptions").select("status").eq("user_id", user.clerk_id),
    // not thrown: someone who has paid opens their card and cancels from this same link
    hiddenFromParents([user.id]).then(
      (hidden) => hidden.get(user.id) ?? null,
      (e: unknown) => {
        console.error("[pay] who gives them Karman:", e instanceof Error ? e.message : e);
        return "unread" as const;
      }
    ),
  ]);
  if (subsError) throw subsError;
  return {
    id: user.id,
    clerkId: user.clerk_id,
    firstName: user.first_name || "your student",
    open: offersPro(plan.planId as PlanId) && !(subs ?? []).some((s) => LIVE.has(s.status ?? "")),
    giver,
    trialDays: proFreeDays(plan, !!subs?.length),
  };
}

export type PayStart = { ok: true; url: string } | { ok: false; reason: "gone" | "has-plan" };

/** Opens Stripe's own checkout for the student's Pro. Throws when Stripe or a read fails: nothing was
 *  charged. `email` is the payer's, when they are signed in. */
export async function startParentPay(
  token: string,
  term: ProTerm,
  site: string,
  email?: string | null
): Promise<PayStart> {
  const student = await payStudent(token);
  if (!student) return { ok: false, reason: "gone" };
  if (student.giver === "unread") throw new Error("Who gives the student Karman could not be read");
  if (!student.open || student.giver) return { ok: false, reason: "has-plan" };
  const spec = findStripePrice(PRO_PLAN.id, term);
  if (!spec) throw new Error(`Pro has no price for ${term}`);
  const page = `${site}${payPath(token)}`;
  const session = await createCheckoutSession({
    customerEmail: email ?? null,
    spec,
    userId: student.clerkId,
    trialDays: student.trialDays,
    // the student holds a Cohort seat that has not opened yet: the day it does, and this plan's end
    notice: await proBesideSeatLine(student.clerkId, term, student.firstName),
    successUrl: `${page}?paid={CHECKOUT_SESSION_ID}`,
    cancelUrl: page,
  });
  if (!session.url) throw new Error("Stripe returned no checkout link");
  await trackServer("checkout_started", student.clerkId, { plan: PRO_PLAN.id, term });
  return { ok: true, url: session.url };
}

/** Back from Stripe: whether this checkout is finished and is this student's. The plan is on their account
 *  from this moment, without waiting for Stripe's own message. */
export const parentPaid = (student: PayStudent, sessionId: string) =>
  confirmPlanPaid(student.clerkId, sessionId);

/** The paid page's own address: it holds the checkout's id, which only the payer has seen. */
export const paidPath = (token: string, sessionId: string) =>
  `${payPath(token)}?paid=${encodeURIComponent(sessionId)}`;

/** Stripe's page for the payer's card, invoices and cancelling, from the paid page. A parent may have no
 *  account here, so the finished checkout's own id is the proof that they paid; it must be this student's.
 *  Null when it is not. */
export async function payerPortalUrl(token: string, sessionId: string): Promise<string | null> {
  const student = await payStudent(token);
  if (!student) return null;
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (session.status !== "complete" || session.metadata?.userId !== student.clerkId || !customer)
    return null;
  return customerPortalUrl(customer, paidPath(token, sessionId), { cancel: true });
}

/** A parent's plan for a student, for the email before the first payment: their address and the page they
 *  cancel on. Null when the student pays for it themselves (or the customer has no email). */
export async function parentPayer(
  student: { id: string; clerkId: string; email: string | null },
  plan: { customerId: string | null; subscriptionId: string },
  site: string
): Promise<{ email: string; manageUrl: string } | null> {
  if (!plan.customerId || isPlaceholderCustomer(plan.customerId)) return null;
  const customer = await stripe.customers.retrieve(plan.customerId);
  if (customer.deleted || !customer.email) return null;
  if (customer.metadata?.userId === student.clerkId) return null;
  if (customer.email.trim().toLowerCase() === student.email?.trim().toLowerCase()) return null;
  const token = payToken(student.id, process.env.CRON_SECRET);
  const { data } = await stripe.checkout.sessions.list({
    subscription: plan.subscriptionId,
    limit: 1,
  });
  return {
    email: customer.email,
    manageUrl:
      token && data[0]
        ? `${site}${paidPath(token, data[0].id)}`
        : `${site}/dashboard/parent?page=account`,
  };
}
