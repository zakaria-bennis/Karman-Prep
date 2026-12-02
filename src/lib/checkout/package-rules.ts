import "server-only";
/*
 * Two rules on Private hours (founder, 2026-12-02):
 *
 * 1. "Cohort students cannot buy one-on-one hours." A Cohort student is refused a package (and extra
 *    hours) at every step: checkout start, the payment page, the Schedule's hours, the guest claim
 *    and the webhook. `holdsCohort` counts every sign of a seat, not only a plan in force: a Cohort
 *    grant (even one paused or revoked), a class membership, a paid seat reservation.
 * 2. "As soon as they get Private, they are auto-canceled from Pro. Make sure that's seamless so they
 *    don't lose Pro features." Once a package is confirmed paid and its grant written, the student's
 *    renewing Practice or Pro plan is cancelled in Stripe at once (`endReplacedPlans`). It runs once
 *    per checkout, never before the payment, and never when it would leave the student worse off:
 *    - only a plan that started before the purchase (a Pro bought later is never touched);
 *    - not when the grant is revoked or the payment refunded or disputed;
 *    - not when the package gives no access yet (the SAT date on the profile has passed: a purchase
 *      counts until the SAT, purchase-access.ts); the founder is told instead.
 *    Stripe's cancel ends the plan now and by default neither refunds nor credits the unused part of
 *    the month (no `prorate`, no `invoice_now`). A cancel Stripe refuses throws, so the webhook is
 *    sent again; a subscription Stripe does not know is treated as ended.
 */
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { getPlan } from "@/lib/plans";
import type { PlanId } from "@/lib/plans/catalog";
import { isPurchaseAccessOpen } from "@/lib/plans/purchase-access";
import { createAdminClient } from "@/lib/supabase/server";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { alertUntilSent } from "@/lib/billing/alerts";

/** Renewing plans a package replaces: Private includes all of them. */
const REPLACED = new Set(["practice", "pro"]);
/** Stripe statuses that bill no more. */
const ENDED = new Set(["canceled", "incomplete_expired"]);
/** Our records' statuses of a plan that bills, or will once its first payment lands. */
const BILLING = ["active", "trialing", "past_due", "unpaid", "incomplete"];
/** Seat reservations that hold a Cohort seat. */
const SEAT_HELD = ["paid", "clearing", "placed"];
/** An environment without SITE_PASSWORD: getPlan reads only what was paid or granted. */
const PAID_ONLY = {} as const;
/** The record that a checkout's cancel has run (webhook_events, unique per source and key). */
const DONE_SOURCE = "package-plan-end";

const db = () => createAdminClient();

/** True on any sign of a Cohort seat: the plan in force, any Cohort grant (paused or revoked too), a
 *  class the student is in, or a held seat reservation. Throws when something cannot be read, so a
 *  package is never sold to a seat by mistake and the webhook retries. */
export async function holdsCohort(studentClerkId: string): Promise<boolean> {
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  if (plan.planIds.includes("cohort")) return true;
  const must = <T>(r: { data: T | null; error: { message: string } | null }, what: string) => {
    if (r.error) throw new Error(`${what} could not be read: ${r.error.message}`);
    return r.data;
  };
  const [grants, user, seats] = await Promise.all([
    db()
      .from("plan_grants")
      .select("id")
      .eq("user_id", studentClerkId)
      .eq("plan_id", "cohort")
      .limit(1),
    db().from("users").select("id").eq("clerk_id", studentClerkId).maybeSingle(),
    db()
      .from("seat_reservations")
      .select("id")
      .eq("clerk_user_id", studentClerkId)
      .in("status", SEAT_HELD)
      .limit(1),
  ]);
  if ((must(grants, "Cohort grants") ?? []).length) return true;
  if ((must(seats, "seat reservations") ?? []).length) return true;
  const id = (must(user, "the account") as { id?: string } | null)?.id;
  if (!id) return false;
  const member = await db()
    .from("cohort_members")
    .select("cohort_id")
    .eq("user_id", id)
    .is("left_at", null)
    .limit(1);
  return (must(member, "class membership") ?? []).length > 0;
}

/** Whether a package bought now would count: a purchase counts until the SAT date on the profile. */
export async function packageWouldCount(
  studentClerkId: string,
  now = new Date()
): Promise<boolean> {
  const { data, error } = await db()
    .from("users")
    .select("sat_test_date")
    .eq("clerk_id", studentClerkId)
    .maybeSingle();
  if (error) throw new Error(`the SAT date could not be read: ${error.message}`);
  const date = (data as { sat_test_date?: string | null } | null)?.sat_test_date ?? null;
  return isPurchaseAccessOpen(date ? date.slice(0, 10) : null, now);
}

type Billing = { stripe_subscription_id: string; plan_id: string };

/** The student's renewing Practice or Pro plans that bill, in our records. */
async function billing(studentClerkId: string): Promise<Billing[]> {
  const { data, error } = await db()
    .from("subscriptions")
    .select("stripe_subscription_id, plan_id, status")
    .eq("user_id", studentClerkId)
    .in("status", BILLING);
  if (error) throw new Error(`subscriptions could not be read: ${error.message}`);
  return ((data ?? []) as (Billing & { status: string })[]).filter(
    (s) => REPLACED.has(s.plan_id) && s.stripe_subscription_id
  );
}

/** The line on the paid screen (and the Stripe receipt page): the renewing plan ended, no more bills.
 *  Said to the payer: "Your" for the student, the student's name for a parent. */
export function endedLine(names: readonly string[], student: string | null = null): string | null {
  if (!names.length) return null;
  const whose = student ? `${student}'s` : "Your";
  return `${whose} ${names.join(" and ")} plan has ended, so you won't be billed for it again. Private includes everything in it.`;
}

/** The paid checkout behind a package: what endReplacedPlans needs from Stripe's session. */
export interface PaidPackage {
  id: string;
  /** Stripe's `created`, in seconds. */
  created: number;
  planId: string;
  paymentIntent: string | Stripe.PaymentIntent | null;
}

const stripeMissing = (e: unknown) =>
  (e as { code?: string; statusCode?: number })?.code === "resource_missing" ||
  (e as { statusCode?: number })?.statusCode === 404;

/** Whether this checkout's cancel already ran. */
async function alreadyRan(checkoutId: string): Promise<boolean> {
  const { data, error } = await db()
    .from("webhook_events")
    .select("id")
    .eq("source", DONE_SOURCE)
    .eq("external_event_id", checkoutId)
    .limit(1);
  if (error) throw new Error(`the cancel record could not be read: ${error.message}`);
  return (data ?? []).length > 0;
}

async function markRan(checkoutId: string, ended: string[]) {
  const { error } = await db().from("webhook_events").insert({
    source: DONE_SOURCE,
    external_event_id: checkoutId,
    event_type: "plan-ended",
    raw_payload: { ended },
    processed: true,
    processed_at: new Date().toISOString(),
  });
  // a second writer (the page and the webhook at once) is fine
  if (error && error.code !== "23505")
    throw new Error(`could not record the cancel: ${error.message}`);
}

/** The grant this checkout wrote, still in force. */
async function grantStands(studentClerkId: string, checkoutId: string): Promise<boolean> {
  const { data, error } = await db()
    .from("plan_grants")
    .select("revoked_at")
    .eq("user_id", studentClerkId)
    .eq("source", "purchase")
    .eq("source_ref", checkoutId)
    .limit(1);
  if (error) throw new Error(`the grant could not be read: ${error.message}`);
  const g = (data ?? [])[0] as { revoked_at: string | null } | undefined;
  return !!g && g.revoked_at === null;
}

/** The payment was refunded (in part) or disputed. */
async function paymentTakenBack(pi: PaidPackage["paymentIntent"]): Promise<boolean> {
  if (!pi) return false;
  const intent = await stripe.paymentIntents.retrieve(typeof pi === "string" ? pi : pi.id, {
    expand: ["latest_charge"],
  });
  const charge = intent.latest_charge;
  if (!charge || typeof charge === "string") return false;
  return charge.refunded || charge.amount_refunded > 0 || charge.disputed;
}

/** Our record of a plan Stripe has ended (the webhook's customer.subscription.deleted writes the
 *  same; this makes it true at once). */
async function markEnded(row: Billing) {
  await db()
    .from("subscriptions")
    .update({ status: "canceled", canceled_at: new Date().toISOString() })
    .eq("stripe_subscription_id", row.stripe_subscription_id);
}

const nameOf = (planId: string) => PLAN_NAMES[planId as PlanId] ?? planId;

/**
 * After a package is confirmed paid and its grant written: ends the student's renewing Practice or
 * Pro plan in Stripe, once per checkout. Returns the names of the plans ended (empty when none, or
 * when it did not apply). Throws when Stripe refuses, so the webhook is retried.
 */
export async function endReplacedPlans(
  studentClerkId: string,
  paid: PaidPackage
): Promise<string[]> {
  if (await alreadyRan(paid.id)) return [];
  if (!(await grantStands(studentClerkId, paid.id))) return [];
  if (await paymentTakenBack(paid.paymentIntent)) return [];
  const rows = await billing(studentClerkId);
  if (!rows.length) {
    await markRan(paid.id, []);
    return [];
  }
  // the package must really give Pro-level access before Pro goes
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  if (!plan.planIds.includes(paid.planId as PlanId)) {
    await alertUntilSent(`package-no-access:${paid.id}`, "package-no-access", {
      subject: "Private bought, but it gives no access yet: Pro kept",
      lines: [
        "A student bought Private hours, but the package does not count yet (most likely the SAT date on their profile has passed).",
        "Their Practice or Pro plan was NOT cancelled, so they lose nothing. Set their SAT date, then cancel the plan by hand.",
        `Checkout ${paid.id}.`,
      ],
    });
    return [];
  }
  const ended: string[] = [];
  for (const row of rows) {
    let sub: Stripe.Subscription | null = null;
    try {
      sub = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
    } catch (error) {
      // Stripe does not know it (a test-mode row, a deleted plan): it bills no one
      if (!stripeMissing(error)) throw error;
      await markEnded(row);
      continue;
    }
    // a plan that started after this purchase is a new choice: never touched
    if (sub.created >= paid.created) continue;
    if (!ENDED.has(sub.status)) {
      try {
        await stripe.subscriptions.cancel(row.stripe_subscription_id, {
          cancellation_details: { comment: `Replaced by Private (checkout ${paid.id})` },
        });
      } catch (error) {
        // the page and the webhook can both get here at once: the other one's cancel won
        const now = await stripe.subscriptions
          .retrieve(row.stripe_subscription_id)
          .then((s) => s.status)
          .catch((e: unknown) => (stripeMissing(e) ? "canceled" : null));
        if (!now || !ENDED.has(now)) {
          const why = error instanceof Error ? error.message : String(error);
          console.error(`[package] could not cancel ${row.stripe_subscription_id}: ${why}`);
          await alertUntilSent(`plan-cancel:${row.stripe_subscription_id}`, "plan-cancel-failed", {
            subject: "A plan to cancel after a Private purchase",
            lines: [
              `A student bought Private hours, but their ${row.plan_id} plan could not be cancelled in Stripe.`,
              "They keep every feature. Stripe will send the payment again and it will be retried.",
              `Subscription ${row.stripe_subscription_id}. ${why}`,
            ],
          }).catch(() => {});
          throw error;
        }
      }
    }
    await markEnded(row);
    ended.push(nameOf(row.plan_id));
  }
  await markRan(paid.id, ended);
  if (ended.length && paid.paymentIntent) {
    // said on the receipt page too, now that it is true (the emailed receipt went out at payment)
    const pi = typeof paid.paymentIntent === "string" ? paid.paymentIntent : paid.paymentIntent.id;
    await stripe.paymentIntents
      .update(pi, { description: endedLine(ended) ?? undefined })
      .catch(() => null);
  }
  return ended;
}

/** The student's first name, for a line said to a parent. */
export async function firstNameOf(clerkId: string): Promise<string | null> {
  const { data } = await db()
    .from("users")
    .select("first_name")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  return (data as { first_name?: string | null } | null)?.first_name ?? null;
}
