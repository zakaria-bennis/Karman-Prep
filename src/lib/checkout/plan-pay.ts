// A renewing plan (Practice, Pro) paid on our own page, /checkout/pay (founder, 2026-11-26: the same
// payment screen as a cohort seat, not Stripe's page), and a private package bought without a call
// (Private 10, Private 20; founder, 2026-11-28). startCheckout opens the checkout and sends the
// buyer to that page with its id; this file is what the page asks: what is to be paid, and whether it
// has been. The plan (or the package's hours) is recorded the moment Stripe says it is paid, without waiting for Stripe's own
// message, which writes the same row when it arrives. Server only.
import type Stripe from "stripe";
import { createPlanPaySession, stripe } from "@/lib/integrations/stripe/client";
import { findStripePrice, type StripePriceSpec } from "@/lib/integrations/stripe/prices";
import {
  purchaseMetadataSchema,
  subscriptionMetadataSchema,
} from "@/lib/integrations/stripe/schemas";
import { subscriptionRow } from "@/lib/integrations/stripe/subscription-row";
import { recordPurchaseGrant } from "@/lib/plans";
import { bankFailed } from "@/lib/billing/rules";
import { alertCheckoutSale } from "@/lib/billing/stripe-events";
import { alertOnce } from "@/lib/billing/alerts";
import {
  endReplacedPlans,
  endedLine,
  holdsCohort,
  plansEnding,
} from "@/lib/checkout/package-rules";
import { createAdminClient } from "@/lib/supabase/server";

const SESSION_ID = /^cs_[A-Za-z0-9_]{10,200}$/;
/** A subscription in one of these states holds its plan. */
const HELD = new Set(["active", "trialing"]);
/** The packages bought on this page in one payment. */
export const PACKAGE_PLAN_IDS = ["private-10", "private-20"] as const;
export const isPackage = (planId: string): planId is (typeof PACKAGE_PLAN_IDS)[number] =>
  (PACKAGE_PLAN_IDS as readonly string[]).includes(planId);

/** Where the payment page lives, for one checkout. Stripe fills the id in when it sends a buyer back. */
export const planPayPath = (sessionId: string) => `/checkout/pay?s=${sessionId}`;
export const planPayReturnUrl = (appUrl: string) =>
  `${appUrl}/checkout/pay?s={CHECKOUT_SESSION_ID}`;

export type PlanPayment =
  | {
      state: "open";
      clientSecret: string;
      /** The checkout behind the one-tap buttons, or "" when it could not be made. */
      tapSecret: string;
      spec: StripePriceSpec;
      /** The buyer's email and mobile number as Stripe holds them, shown on the page. */
      email: string;
      phone: string;
    }
  /** "clearing": paid from a bank, which takes a few days to arrive. The plan is on meanwhile. */
  | {
      state: "paid" | "clearing";
      spec: StripePriceSpec;
      /** The mobile number given with the payment, "" when Stripe has none. */
      phone: string;
      /** A package that ended the student's Practice or Pro plan: the line saying so, else null. */
      ended?: string | null;
    }
  /** The checkout ran out before it was paid (Stripe keeps one for a day): a new one is opened.
   *  "failed": it was paid from a bank whose money never arrived; a new one is opened, saying so. */
  | { state: "gone" | "failed"; spec: StripePriceSpec };

/** This account's own checkout for a student plan or a package, or null: a made-up id, somebody
 *  else's, or something else (the tutor plan, a cohort seat). A package a parent pays for a student
 *  is the parent's to pay (buyerId), not the student's. */
async function mine(userId: string, sessionId: string) {
  if (!SESSION_ID.test(sessionId)) return null;
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["subscription", "customer", "payment_intent"],
  });
  if (session.mode === "payment") {
    const meta = purchaseMetadataSchema.safeParse(session.metadata ?? {});
    const payer = meta.success ? (meta.data.buyerId ?? meta.data.userId) : null;
    if (!meta.success || payer !== userId || !isPackage(meta.data.planId)) return null;
    const spec = findStripePrice(meta.data.planId);
    return spec ? { session, spec } : null;
  }
  const meta = subscriptionMetadataSchema.safeParse(session.metadata ?? {});
  if (!meta.success || meta.data.userId !== userId || session.mode !== "subscription") return null;
  if (meta.data.planId === "tutor-affiliate") return null;
  const spec = findStripePrice(meta.data.planId, meta.data.term);
  return spec ? { session, spec } : null;
}

/** The mobile number given with the payment, as Stripe holds it ("+15551234567"), or "". */
const phoneOf = (session: Stripe.Checkout.Session) =>
  session.customer_details?.phone ?? customerOf(session)?.phone ?? "";

/** The Stripe customer on a checkout, when it was read whole. */
const customerOf = (session: Stripe.Checkout.Session) =>
  session.customer && typeof session.customer !== "string" && !session.customer.deleted
    ? session.customer
    : null;

/** A finished checkout as the page says it: a bank payment is accepted but not yet arrived. */
const stateOf = (session: Stripe.Checkout.Session) =>
  session.payment_status === "unpaid" ? ("clearing" as const) : ("paid" as const);

/** Writes the plan to the account from a finished checkout. The webhook writes the same row. The
 *  mobile number given on the page is kept on the Stripe customer, where the founder reads it (he
 *  calls a family who bought a package without a call). A paid package then ends the student's
 *  Practice or Pro plan (package-rules.ts); if Stripe refuses, the webhook tries again. Returns the
 *  line naming the plans it ended, "" when none, or false when nothing was recorded. */
async function record(
  session: Stripe.Checkout.Session,
  spec: StripePriceSpec
): Promise<string | false> {
  const customer = customerOf(session);
  const phone = session.customer_details?.phone;
  if (customer && phone && phone !== customer.phone)
    await stripe.customers.update(customer.id, { phone }).catch(() => null);
  if (session.mode === "payment") {
    // a bank payment is on its way: the webhook grants the package when it arrives
    if (session.payment_status === "unpaid") return "";
    const userId = session.metadata?.userId ?? "";
    const planId = spec.planId;
    if (!isPackage(planId)) return false;
    try {
      // never hours on a Cohort seat: the founder is told, to refund it
      if (await holdsCohort(userId)) {
        await alertCohortPackage(session);
        return false;
      }
      await recordPurchaseGrant({ userId, planId, checkoutSessionId: session.id });
    } catch (e) {
      console.error("[plan-pay] could not record the package", e);
      return false;
    }
    const ended = await endReplacedPlans(userId, session.id).catch(() => []);
    return endedLine(ended) ?? "";
  }
  const sub = session.subscription;
  const parsed = sub && typeof sub !== "string" ? subscriptionRow(sub) : null;
  if (!parsed) return false;
  const { error } = await createAdminClient()
    .from("subscriptions")
    .upsert(parsed.row, { onConflict: "stripe_subscription_id" });
  if (error) console.error("[plan-pay] could not record the plan", error.message);
  return error ? false : "";
}

/** A package paid for a Cohort seat (refused before payment, so only a race could do it): no hours,
 *  and the founder hears once, to refund it. The webhook does the same. */
export async function alertCohortPackage(session: Stripe.Checkout.Session): Promise<void> {
  await alertOnce(`cohort-package:${session.id}`, "cohort-package", {
    subject: "Private hours paid for a Cohort student: refund",
    lines: [
      "Cohort students cannot buy Private hours, so none were added.",
      `Refund checkout ${session.id} in Stripe.`,
    ],
  });
}

/** The moment a payment is made on the page: asks Stripe whether this checkout is finished, and if so
 *  the account holds the plan from now. */
export async function confirmPlanPaid(
  userId: string,
  sessionId: string
): Promise<{ state: "paid" | "clearing"; phone: string; ended: string | null } | false> {
  try {
    const found = await mine(userId, sessionId);
    if (!found || found.session.status !== "complete") return false;
    const { session, spec } = found;
    const ended = await record(session, spec);
    if (ended === false) return false;
    // the founder hears of a card sale now; a bank one when the money arrives (the webhook). Sent
    // once, whichever of this page and the webhook gets there first (billing/alerts.ts).
    await alertCheckoutSale(session);
    return { state: stateOf(session), phone: phoneOf(session), ended: ended || null };
  } catch (e) {
    console.error("[plan-pay] could not confirm the payment with Stripe", e);
    return false;
  }
}

/** What the payment page shows for this checkout. Null when it is not this account's to pay. */
export async function planPayment(
  userId: string,
  sessionId: string,
  appUrl: string
): Promise<PlanPayment | null> {
  try {
    const found = await mine(userId, sessionId);
    if (!found) return null;
    const { session, spec } = found;
    if (bankFailed(session)) return { state: "failed", spec };
    if (session.status === "complete") {
      const ended = await record(session, spec);
      return { state: stateOf(session), spec, phone: phoneOf(session), ended: ended || null };
    }
    // a Cohort seat is not offered hours (founder, 2026-12-02): the page does not open
    if (session.mode === "payment" && (await holdsCohort(session.metadata?.userId ?? "")))
      return null;
    // a renewing plan paid with the page's other checkout (the one-tap buttons have their own):
    // nothing is left to pay. A second package is a real purchase (more hours), so it is not asked.
    if (session.mode === "subscription") {
      const { data: held } = await createAdminClient()
        .from("subscriptions")
        .select("plan_id, status")
        .eq("user_id", userId);
      if (held?.some((s) => s.plan_id === spec.planId && HELD.has(s.status)))
        return { state: "paid", spec, phone: phoneOf(session) };
    }
    if (session.status !== "open" || !session.client_secret) return { state: "gone", spec };
    const customer = customerOf(session);
    // the one-tap buttons have a checkout of their own (see createPlanPaySession)
    const tap = customer
      ? await createPlanPaySession({
          customerId: customer.id,
          spec,
          // the student the plan or hours are for, and the parent paying, as on the first checkout
          userId: session.metadata?.userId ?? userId,
          ...(session.metadata?.buyerId ? { buyerId: session.metadata.buyerId } : {}),
          returnUrl: planPayReturnUrl(appUrl),
          tap: true,
          receiptNote:
            session.mode === "payment"
              ? endedLine(await plansEnding(session.metadata?.userId ?? userId))
              : null,
        }).catch(() => null)
      : null;
    return {
      state: "open",
      clientSecret: session.client_secret,
      tapSecret: tap?.client_secret ?? "",
      spec,
      email: customer?.email ?? "",
      phone: customer?.phone ?? "",
    };
  } catch (e) {
    console.error("[plan-pay] could not open the payment", e);
    return null;
  }
}
