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
import { offersPro, type Giver } from "@/lib/portal/locks";
import { createAdminClient } from "@/lib/supabase/server";
import { PRO_PLAN, PRO_TERMS, PRO_TRIAL, formatPrice, type ProTerm } from "@/lib/marketing/offer";
import { nextPayment } from "@/lib/billing/next-payment";
import { hiddenFromParents } from "@/lib/school/offers";
import { customerPortalUrl, isPlaceholderCustomer } from "@/lib/billing-portal/stripe";
import { createCheckoutSession, stripe } from "@/lib/integrations/stripe/client";
import { findStripePrice } from "@/lib/integrations/stripe/prices";
import { trackServer } from "@/lib/analytics/server";
import { canceledWords, paidWords } from "@/app/dashboard/student/_portal/trial/words";
import { givenProLine, proBesideSeatLine } from "./deposit-line";
import { confirmPlanPaid } from "./plan-pay";
import { paidKey, payPath, payToken, payerMark, readPayToken, sameKey } from "./pay-link";

/** What a parent reads before paying for a student whose Cohort seat waits to open: what becomes of a renewing plan
 *  that day, and of the 12 months. Null for everyone else. */
export async function besideSeat(student: PayStudent) {
  const [renews, year] = await Promise.all([
    proBesideSeatLine(student.clerkId, undefined, student.firstName),
    proBesideSeatLine(student.clerkId, "year", student.firstName),
  ]);
  return renews && year ? { renews, year } : null;
}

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
  /** Free days before the first payment: only on a student's first plan. */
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
  const [{ planId }, { data: subs, error: subsError }, giver] = await Promise.all([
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
    open: offersPro(planId as PlanId) && !(subs ?? []).some((s) => LIVE.has(s.status ?? "")),
    giver,
    trialDays: subs?.length ? 0 : PRO_TRIAL.days,
  };
}

export type PayStart = { ok: true; url: string } | { ok: false; reason: "gone" | "has-plan" };

/** Opens Stripe's own checkout for the student's Pro. Throws when Stripe or a read fails: nothing was
 *  charged. `email` is the payer's, when they are signed in. */
export async function startParentPay(
  token: string,
  term: ProTerm,
  site: string,
  email?: string | null,
  /** The mark kept on the browser they pay in (payer-here.ts). */
  held?: string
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
    ...(held ? { payer: payerMark(held) } : {}),
    spec,
    userId: student.clerkId,
    trialDays: student.trialDays,
    // the student holds a Cohort seat that has not opened yet: the day it does, and this plan's end
    notice:
      (await proBesideSeatLine(student.clerkId, term, student.firstName)) ??
      (await givenProLine(student.clerkId, student.firstName)),
    successUrl: `${page}?paid={CHECKOUT_SESSION_ID}`,
    // back with the length they picked, which would be the 3 months it opens on
    cancelUrl: `${page}?term=${term}`,
  });
  if (!session.url) throw new Error("Stripe returned no checkout link");
  await trackServer("checkout_started", student.clerkId, { plan: PRO_PLAN.id, term });
  return { ok: true, url: session.url };
}

/** Back from Stripe: whether this checkout is finished and is this student's. The plan is on their account
 *  from this moment, without waiting for Stripe's own message. */
export const parentPaid = (student: PayStudent, sessionId: string) =>
  confirmPlanPaid(student.clerkId, sessionId);

/** What the paid page says of the money, from Stripe as it is now: what was paid, or the first payment and its
 *  day, left as a mark for the browser (dates/reader-day.ts). Null when it can't be read. */
export async function paidLine(student: PayStudent, sessionId: string): Promise<string | null> {
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription.latest_invoice"],
    });
    const sub = session.subscription;
    const term = PRO_TERMS.find((t) => t.term === session.metadata?.term);
    if (session.metadata?.userId !== student.clerkId || session.status !== "complete") return null;
    if (!term || !sub || typeof sub === "string") return null;
    // ended before its time: the student bought hours, or a Cohort seat opened
    if (sub.status === "canceled") return PLAN_ENDED;
    const seat = (await besideSeat(student)) !== null;
    if (sub.status === "trialing" && sub.trial_end) {
      if (sub.cancel_at_period_end || (sub.cancel_at && sub.cancel_at <= sub.trial_end))
        return canceledWords(sub.trial_end * 1000);
      const first = await nextPayment(sub.id, term.price);
      return paidWords(term.term, { first, at: sub.trial_end * 1000 }, seat);
    }
    // a card that had its free days paid on the plan's first bill, not at the checkout
    const bill = sub.latest_invoice;
    const paid = session.amount_total || (bill && typeof bill !== "string" ? bill.amount_paid : 0);
    return sub.status === "active" && paid
      ? paidWords(term.term, { paid: money(paid) }, seat)
      : null;
  } catch (e) {
    console.error("[parent-pay] the payment's words were not read", e);
    return null;
  }
}
export const PLAN_ENDED = "This plan has ended. Nothing more is charged for it.";
const money = (cents: number) =>
  cents % 100 ? `$${(cents / 100).toFixed(2)}` : formatPrice(cents / 100);

/** The paid page's own address. Alone it proves nothing: it can be copied, or read on a shared computer, and then
 *  showed another family's payment and its Cancel (2027-01-01). `key`: from a payer's email. */
export const paidPath = (token: string, sessionId: string, key?: string | null) =>
  `${payPath(token)}?paid=${encodeURIComponent(sessionId)}${key ? `&k=${encodeURIComponent(key)}` : ""}`;

/** What shows that someone is the one who paid: the mark on the browser they paid in, or the key in the links we
 *  email them. */
export interface PayerProof {
  held?: string | null;
  key?: string | null;
}

/** Whether this is the one who paid. Throws when Stripe cannot be read. */
export async function isCheckoutPayer(sessionId: string, proof: PayerProof): Promise<boolean> {
  if (sameKey(proof.key, paidKey(sessionId, process.env.CRON_SECRET))) return true;
  if (!proof.held) return false;
  const { metadata } = await stripe.checkout.sessions.retrieve(sessionId);
  return sameKey(metadata?.payer, payerMark(proof.held));
}

/** Stripe's page for the payer's card, invoices and cancelling, from the paid page. A parent may have no
 *  account here, so the proof is theirs (isCheckoutPayer), and the finished checkout must be this student's.
 *  Null when it is not. */
export async function payerPortalUrl(
  token: string,
  sessionId: string,
  proof: PayerProof
): Promise<string | null> {
  const student = await payStudent(token);
  if (!student || !(await isCheckoutPayer(sessionId, proof))) return null;
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (session.status !== "complete" || session.metadata?.userId !== student.clerkId || !customer)
    return null;
  return customerPortalUrl(customer, paidPath(token, sessionId, proof.key), { cancel: true });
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
        ? `${site}${paidPath(token, data[0].id, paidKey(data[0].id, process.env.CRON_SECRET))}`
        : `${site}/dashboard/parent?page=account`,
  };
}
