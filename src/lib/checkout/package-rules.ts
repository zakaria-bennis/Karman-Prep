import "server-only";
/*
 * Two rules on Private hours (founder, 2026-12-02):
 *
 * 1. "Cohort students cannot buy one-on-one hours." A Cohort seat is refused a package at every step:
 *    the checkout start, the payment page and the webhook. The portals offer none.
 * 2. "As soon as they get Private, they are auto-canceled from Pro. Make sure that's seamless so they
 *    don't lose Pro features." Once a package is confirmed paid, the student's renewing Practice or
 *    Pro plan is cancelled in Stripe, at once. Never before the payment: until then the plan stays.
 *    Private includes everything in Pro (src/lib/plans/catalog.ts), and its grant is written before
 *    the cancel, so no feature is lost in between. Stripe's cancel ends the plan now and, by default,
 *    neither refunds nor credits the unused part of the month (no `prorate`, no `invoice_now`).
 *    A cancel Stripe refuses is thrown: the webhook answers 500, Stripe sends the event again (the
 *    grant is idempotent, so only the cancel is retried), the failure shows under Broken in admin,
 *    and the founder gets one alert. The student keeps everything meanwhile.
 */
import { stripe } from "@/lib/integrations/stripe/client";
import { getPlan } from "@/lib/plans";
import type { PlanId } from "@/lib/plans/catalog";
import { createAdminClient } from "@/lib/supabase/server";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { alertOnce } from "@/lib/billing/alerts";

/** Shown when a Cohort student, or a parent for one, tries to buy Private hours. */
export const COHORT_NO_HOURS = "Private hours aren't offered with the Cohort.";

/** Renewing plans a package replaces: Private includes all of them. */
const REPLACED = new Set(["practice", "pro"]);
/** Stripe statuses that bill no more. */
const ENDED = new Set(["canceled", "incomplete_expired"]);
/** A subscription in one of these states still bills. */
const BILLING = ["active", "trialing", "past_due", "unpaid"];
/** An environment without SITE_PASSWORD: getPlan reads only what was paid or granted. */
const PAID_ONLY = {} as const;

/** True when the student holds a Cohort seat (paid or granted). Throws when it cannot be read: the
 *  checkout then fails and the webhook is retried, so a package is never sold to a seat by mistake
 *  and never withheld from a buyer by a passing fault. */
export async function holdsCohort(studentClerkId: string): Promise<boolean> {
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  return plan.planIds.includes("cohort");
}

type Billing = { stripe_subscription_id: string; plan_id: string };

/** The student's renewing Practice or Pro plans still billing in our records. */
async function billing(studentClerkId: string): Promise<Billing[]> {
  const { data, error } = await createAdminClient()
    .from("subscriptions")
    .select("stripe_subscription_id, plan_id, status")
    .eq("user_id", studentClerkId)
    .in("status", BILLING);
  if (error) throw new Error(`subscriptions could not be read: ${error.message}`);
  return ((data ?? []) as (Billing & { status: string })[]).filter(
    (s) => REPLACED.has(s.plan_id) && s.stripe_subscription_id
  );
}

/** The plan names a package will end ("Pro"), for the receipt's line before payment. */
export async function plansEnding(studentClerkId: string): Promise<string[]> {
  return billing(studentClerkId).then(
    (rows) => rows.map((r) => PLAN_NAMES[r.plan_id as PlanId] ?? r.plan_id),
    () => []
  );
}

/** The line on the paid screen and the receipt: the renewing plan has ended, no more bills. */
export const endedLine = (names: readonly string[]) =>
  names.length
    ? `Your ${names.join(" and ")} plan has ended, so you won't be billed for it again. Private includes everything in it.`
    : null;

/**
 * After a package is confirmed paid (and its grant written): cancels the student's renewing Practice
 * or Pro plan in Stripe now. Safe to call again: a plan already cancelled is skipped. Returns the
 * names of the plans ended. Throws when Stripe refuses, so the webhook is retried.
 */
export async function endReplacedPlans(
  studentClerkId: string,
  checkoutSessionId: string
): Promise<string[]> {
  const rows = await billing(studentClerkId);
  const ended: string[] = [];
  for (const row of rows) {
    const over = async () =>
      ENDED.has((await stripe.subscriptions.retrieve(row.stripe_subscription_id)).status);
    try {
      if (!(await over()))
        await stripe.subscriptions.cancel(row.stripe_subscription_id, {
          cancellation_details: { comment: `Replaced by Private (checkout ${checkoutSessionId})` },
        });
    } catch (error) {
      // the payment page and the webhook can both get here at once (seen in the walk, 2026-12-02):
      // the other one's cancel won, so it is done
      if (await over().catch(() => false)) {
        ended.push(...(await markEnded(row)));
        continue;
      }
      const why = error instanceof Error ? error.message : String(error);
      console.error(`[package] could not cancel ${row.stripe_subscription_id}: ${why}`);
      await alertOnce(`plan-cancel:${row.stripe_subscription_id}`, "plan-cancel-failed", {
        subject: "A plan to cancel after a Private purchase",
        lines: [
          `A student bought Private hours, but their ${row.plan_id} plan could not be cancelled in Stripe.`,
          "They keep every feature. Stripe will send the payment again and it will be retried.",
          `Subscription ${row.stripe_subscription_id}. ${why}`,
        ],
      });
      throw error;
    }
    ended.push(...(await markEnded(row)));
  }
  return ended;
}

/** Our record of a plan Stripe has ended; the webhook's customer.subscription.deleted writes the same,
 *  this makes it true at once. Returns the plan's name. */
async function markEnded(row: Billing): Promise<string[]> {
  await createAdminClient()
    .from("subscriptions")
    .update({ status: "canceled", canceled_at: new Date().toISOString() })
    .eq("stripe_subscription_id", row.stripe_subscription_id);
  return [PLAN_NAMES[row.plan_id as PlanId] ?? row.plan_id];
}
