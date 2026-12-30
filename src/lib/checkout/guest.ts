// ============================================================
// Finishing a purchase that was paid before the buyer had an account.
// Nobody starts one any more: an account comes before any payment
// (founder, 2026-11-25; /checkout/start). What stays here is the way
// out for a checkout opened under the old rule (2026-11-14): Stripe
// sends that buyer to /checkout/done with the checkout session's id,
// they make an account (or sign in), and that account claims the
// purchase. Until then nothing in our database points at the payment:
// Stripe holds it, and the session id (long, unguessable, shown only to
// the buyer and emailed to the address they paid with) is the claim.
// Delete this file, /checkout/done and the webhook's guest branch once
// Stripe shows no unclaimed guest payment. Server only.
// ============================================================

import { alertGivenBack, moneyWentBack } from "@/lib/billing/given-back";
import {
  alertCohortOverPrivate,
  endClaimedPlan,
  endReplacedPlans,
  replacesRenewing,
  holdsCohort,
} from "@/lib/checkout/package-rules";
import { alertUntilSent } from "@/lib/billing/alerts";
import type Stripe from "stripe";
import { z } from "zod";
import { trackServer } from "@/lib/analytics/server";
import { stripe } from "@/lib/integrations/stripe/client";
import { isSubscriptionPlan } from "@/lib/integrations/stripe/prices";
import { finishSetup } from "@/lib/mail/parent";
import { sendMail } from "@/lib/mail/send";
import { recordPurchaseGrant } from "@/lib/plans";
import { keepDeposit } from "@/lib/plans/cohort-deposits";
import { ONE_TIME_PLAN_IDS, SUBSCRIPTION_PLAN_IDS } from "@/lib/plans/catalog";
import { createAdminClient } from "@/lib/supabase/server";
import { exactly } from "@/lib/db/exact-email";

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

/** Stripe's checkout session ids: "cs_test_..." or "cs_live_...". */
export const sessionIdSchema = z.string().regex(/^cs_(test|live)_[A-Za-z0-9]{10,200}$/);

/** Where the buyer lands after paying. */
export const donePath = (sessionId: string) => `/checkout/done?s=${sessionId}`;

const guestMeta = z.object({
  guest: z.literal("1"),
  planId: z.enum([...SUBSCRIPTION_PLAN_IDS, ...ONE_TIME_PLAN_IDS]),
  term: z.string(),
  claimedBy: z.string().optional(),
});

export type GuestPurchase =
  | { state: "missing" } // not ours, not paid, or never existed
  | { state: "open"; email: string | null; hasAccount: boolean } // paid, waiting for an account
  | { state: "claimed"; by: string };

async function paidGuestSession(sessionId: string) {
  if (!sessionIdSchema.safeParse(sessionId).success) return null;
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["subscription"] });
  } catch {
    return null;
  }
  const meta = guestMeta.safeParse(session.metadata);
  if (!meta.success || session.status !== "complete" || session.payment_status === "unpaid")
    return null;
  return { session, meta: meta.data };
}

/** What stands behind a /checkout/done link. */
export async function guestPurchase(sessionId: string): Promise<GuestPurchase> {
  const found = await paidGuestSession(sessionId);
  if (!found) return { state: "missing" };
  if (found.meta.claimedBy) return { state: "claimed", by: found.meta.claimedBy };
  const email = found.session.customer_details?.email?.toLowerCase() ?? null;
  let hasAccount = false;
  if (email) {
    const { data } = await createAdminClient()
      .from("users")
      .select("id")
      .ilike("email", exactly(email))
      .limit(1);
    hasAccount = !!data?.length;
  }
  return { state: "open", email, hasAccount };
}

/**
 * Gives a paid guest purchase to an account. Safe to repeat: the same account claiming twice is
 * "ok" again; a second account is refused. "missing" when the link is not a paid guest purchase.
 */
export async function claimGuestPurchase(
  sessionId: string,
  userId: string
): Promise<"ok" | "taken" | "missing" | "cohort"> {
  const found = await paidGuestSession(sessionId);
  if (!found) return "missing";
  const { session, meta } = found;
  if (meta.claimedBy && meta.claimedBy !== userId) return "taken";

  const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (!customerId) return "missing";

  if (isSubscriptionPlan(meta.planId)) {
    const sub = session.subscription as Stripe.Subscription | null;
    if (!sub || typeof sub === "string") return "missing";
    const item = sub.items?.data?.[0];
    const { error } = await createAdminClient()
      .from("subscriptions")
      .upsert(
        {
          user_id: userId,
          stripe_customer_id: customerId,
          stripe_subscription_id: sub.id,
          plan_id: meta.planId,
          billing_term: meta.term,
          status: sub.status,
          current_period_end: item?.current_period_end
            ? new Date(item.current_period_end * 1000).toISOString()
            : null,
          canceled_at: null,
        },
        { onConflict: "stripe_subscription_id" }
      );
    if (error) throw error;
    // From here the webhook knows whose subscription this is (renewals, plan changes, the end).
    await stripe.subscriptions.update(sub.id, {
      metadata: { userId, planId: meta.planId, term: meta.term },
    });
    // a student who already holds Private: this plan meets the same rule as at the purchase
    await endLater(session.id, () =>
      endClaimedPlan(userId, { stripe_subscription_id: sub.id, plan_id: meta.planId })
    );
  } else {
    const planId = meta.planId as (typeof ONE_TIME_PLAN_IDS)[number];
    const pack = planId === "private-10" || planId === "private-20";
    // granted only while its payment stands (given-back.ts); asked first, so the founder is
    // never told to refund one already refunded
    if (await moneyWentBack(session.payment_intent)) {
      await alertGivenBack(session.id, planId);
      return "missing";
    }
    // never hours on a Cohort seat (founder, 2026-12-02): the founder is told, to refund it
    if (pack && (await holdsCohort(userId))) {
      // the outcome stands even when the email fails: its record is written first and shows on the
      // admin portal's Today unsent, and opening this link again sends it (the webhook does not: a
      // guest checkout is claimed here only)
      await alertUntilSent(`cohort-package:${session.id}`, "cohort-package", {
        subject: "Private hours paid for a Cohort student: refund",
        lines: [
          "Cohort students cannot buy Private hours, so none were added.",
          `Refund checkout ${session.id} in Stripe.`,
        ],
      }).catch((e) => console.error("[guest] cohort alert", e));
      return "cohort";
    }
    // a Cohort deposit's own terms first: its seat opens two weeks before the first class
    await keepDeposit(session);
    await recordPurchaseGrant({ userId, planId, checkoutSessionId: session.id });
    // the Cohort on top of Private hours: the founder is told (recorded first; never blocks the claim)
    if (planId === "cohort")
      await alertCohortOverPrivate(userId, session.id).catch((e) =>
        console.error("[guest] cohort over private alert", e)
      );
  }
  // The customer is this account's from now on (Manage plan, the next purchase).
  await stripe.customers.update(customerId, { metadata: { userId } });
  if (!meta.claimedBy) {
    await stripe.checkout.sessions.update(session.id, {
      metadata: { ...session.metadata, claimedBy: userId },
    });
    const sub = session.subscription as Stripe.Subscription | null;
    await trackServer(sub?.status === "trialing" ? "trial_started" : "paid", userId, {
      plan: meta.planId,
    });
  }
  // Private and the Cohort include all of Pro: the student's Pro plan ends
  // (package-rules.ts), once the claim above is saved, so a cancel that fails cannot leave the
  // purchase unclaimed
  if (replacesRenewing(meta.planId))
    await endLater(session.id, () =>
      endReplacedPlans(userId, {
        id: session.id,
        created: session.created,
        planId: meta.planId,
        paymentIntent: session.payment_intent,
        customer: customerId,
        buyerId: session.metadata?.buyerId ?? null,
      })
    );
  return "ok";
}

/** The plan cancel after a claim: the claim is already saved, so a failure must not undo it, and
 *  nothing retries a guest checkout but the visitor; the founder is told instead (kept on Today). */
async function endLater(checkoutId: string, end: () => Promise<string[]>): Promise<void> {
  try {
    await end();
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    console.error(`[guest] plan cancel after claim ${checkoutId}: ${why}`);
    await alertUntilSent(`guest-plan-end:${checkoutId}`, "plan-cancel-failed", {
      subject: "A plan to cancel after a Private purchase",
      lines: [
        "A guest purchase was claimed, but the student's Pro plan could not be checked or cancelled. They keep every feature.",
        "Check the student's plans in Stripe and cancel any Pro plan that started before the Private payment.",
        `Checkout ${checkoutId}. ${why}`,
      ],
    }).catch((e) => console.error("[guest] plan cancel alert", e));
  }
}

/**
 * The email a guest buyer gets when the payment lands: the link that opens their plan, in case the
 * tab was closed before the account was made. Never throws: a failed email must not fail a webhook.
 */
export async function sendFinishEmail(session: Stripe.Checkout.Session): Promise<void> {
  const to = session.customer_details?.email;
  if (!to || session.metadata?.claimedBy) return;
  try {
    await sendMail(to, finishSetup({ url: `${appUrl()}${donePath(session.id)}` }));
  } catch (e) {
    console.error("[checkout] finish email failed", e);
  }
}
