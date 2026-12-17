import "server-only";
/*
 * Two rules on Private hours (founder, 2026-12-02):
 *
 * 1. "Cohort students cannot buy one-on-one hours." A student on the Cohort now (cohort-now.ts) is
 *    refused a package and extra hours at every step: checkout start, the payment page, the
 *    Schedule's hours, the guest claim and the webhook; the screens use the same check to hide the
 *    offer.
 * 2. "As soon as they get Private, they are auto-canceled from Pro. Make sure that's seamless so they
 *    don't lose Pro features." Once a package is confirmed paid and its grant written, the student's
 *    renewing Practice or Pro plan is cancelled in Stripe at once (`endReplacedPlans`). It runs once
 *    per checkout, never before the payment, and never when it would leave the student worse off:
 *    - only a plan that started before the payment; one started after it is left running and the
 *      founder is told (it bills beside Private);
 *    - not when the grant is revoked or the payment refunded or disputed;
 *    - not when the package gives no access yet (the SAT date on the profile has passed: a purchase
 *      counts until the SAT, purchase-access.ts), nor when its SAT day has begun in Central (the
 *      package would count only until noon UTC the next day); the founder is told instead.
 *    A plan kept because its SAT date had passed ends once a later date is saved (endKeptPlans), from
 *    the save itself or, if Stripe refused then, from the student's next portal load.
 *    Plans are found in our records and in Stripe (a Pro whose record has not arrived yet).
 *    Stripe's cancel ends the plan now and by default neither refunds nor credits the unused part of
 *    the month (no `prorate`, no `invoice_now`). A cancel Stripe refuses throws, so the webhook is
 *    sent again; a subscription Stripe does not know is treated as ended.
 */
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { getPlan } from "@/lib/plans";
import type { PlanId } from "@/lib/plans/catalog";
import { packageSaleEnds } from "./sale-window";
import { testDateOpen } from "@/lib/dates/test-day";
import { createAdminClient } from "@/lib/supabase/server";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { alertUntilSent } from "@/lib/billing/alerts";
import { stripeKeyMode } from "@/lib/integrations/key-mode";

export { holdsCohort } from "./cohort-now";

/** Renewing plans a package replaces: Private includes all of them. */
const REPLACED = new Set(["practice", "pro"]);
/** Stripe statuses that bill no more. */
const ENDED = new Set(["canceled", "incomplete_expired"]);
/** Our records' statuses of a plan that bills, or will once its first payment lands. */
const BILLING = ["active", "trialing", "past_due", "unpaid", "incomplete"];
/** An environment without SITE_PASSWORD: getPlan reads only what was paid or granted. */
const PAID_ONLY = {} as const;
/** The record that a checkout's cancel has run (webhook_events, unique per source and key). */
const DONE_SOURCE = "package-plan-end";
/** The record that a checkout's package kept Practice or Pro because it gave no access yet. */
const KEPT_SOURCE = "package-plan-kept";

const db = () => createAdminClient();

/** When a package for this student stops being sold: midnight Central as their SAT day starts
 *  (sale-window.ts). Null while they have no SAT date. Throws when the date cannot be read, so nothing
 *  is sold, or recorded as fine, on a guess. */
export async function packageSaleEndsFor(studentClerkId: string): Promise<Date | null> {
  return packageSaleEnds(await savedSatDate(studentClerkId));
}

/** Whether the student has paid for a Private package that was never withdrawn (refunded or revoked),
 *  whether or not it gives access now. Throws when it cannot be read. */
export async function holdsPrivatePurchase(studentClerkId: string): Promise<boolean> {
  const { data, error } = await db()
    .from("plan_grants")
    .select("id")
    .eq("user_id", studentClerkId)
    .eq("source", "purchase")
    .in("plan_id", ["private-10", "private-20"])
    .is("revoked_at", null)
    .limit(1);
  if (error) throw new Error(`the Private purchases could not be read: ${error.message}`);
  return (data ?? []).length > 0;
}

/** The SAT date saved on the student's account (YYYY-MM-DD), or null. Throws when it cannot be read. */
async function savedSatDate(studentClerkId: string): Promise<string | null> {
  const { data, error } = await db()
    .from("users")
    .select("sat_test_date")
    .eq("clerk_id", studentClerkId)
    .maybeSingle();
  if (error) throw new Error(`the SAT date could not be read: ${error.message}`);
  const day = (data as { sat_test_date?: string | null } | null)?.sat_test_date ?? null;
  return day ? day.slice(0, 10) : null;
}

/** Whether a package or hours paid at `at` came in before the sale ended. */
export const paidInTime = (ends: Date | null, at: Date) => !ends || at.getTime() < ends.getTime();

type Billing = { stripe_subscription_id: string; plan_id: string };

/** The student's renewing Practice or Pro plans that bill, in our records and in Stripe (a plan whose
 *  record has not arrived yet), looked up on the checkout's customer and the student's own. */
async function billing(
  studentClerkId: string,
  checkoutCustomer: string | null
): Promise<Billing[]> {
  const { data, error } = await db()
    .from("subscriptions")
    .select("stripe_subscription_id, stripe_customer_id, plan_id, status")
    .eq("user_id", studentClerkId);
  if (error) throw new Error(`subscriptions could not be read: ${error.message}`);
  type Row = Billing & { status: string; stripe_customer_id: string | null };
  const all = (data ?? []) as Row[];
  const found = new Map<string, Billing>();
  for (const r of all)
    if (BILLING.includes(r.status) && REPLACED.has(r.plan_id) && r.stripe_subscription_id)
      found.set(r.stripe_subscription_id, r);
  const known = new Set(all.map((r) => r.stripe_subscription_id));
  const customers = new Set(
    [checkoutCustomer, ...all.map((r) => r.stripe_customer_id)].filter(
      (c): c is string => !!c && c.startsWith("cus_")
    )
  );
  for (const customer of customers) {
    // every page: a family with many old plans must not hide a live one past the first page
    const listed = await stripe.subscriptions
      .list({ customer, status: "all", limit: 100 })
      .autoPagingToArray({ limit: 1000 })
      .catch((e: unknown) => {
        if (stripeMissing(e)) return [] as Stripe.Subscription[];
        throw e;
      });
    for (const sub of listed) {
      const planId = sub.metadata?.planId ?? "";
      if (known.has(sub.id) || ENDED.has(sub.status) || !REPLACED.has(planId)) continue;
      if (sub.metadata?.userId !== studentClerkId) continue;
      found.set(sub.id, { stripe_subscription_id: sub.id, plan_id: planId });
    }
  }
  return [...found.values()];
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
  /** The checkout's Stripe customer. */
  customer?: string | Stripe.Customer | Stripe.DeletedCustomer | null;
  /** A parent who paid for the student (metadata.buyerId), for the receipt's wording. */
  buyerId?: string | null;
}

const stripeMissing = (e: unknown) =>
  (e as { code?: string; statusCode?: number })?.code === "resource_missing" ||
  (e as { statusCode?: number })?.statusCode === 404;

/** Whether "Stripe does not know this checkout" can be trusted: always for a test checkout (a test row,
 *  on whichever database), for a live one only when Stripe was asked with a live key. */
function oursToSettle(checkoutId: string): boolean {
  if (checkoutId.startsWith("cs_test_")) return true;
  return checkoutId.startsWith("cs_live_") && stripeKeyMode() === "live";
}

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
  await record(DONE_SOURCE, checkoutId, "plan-ended", { ended });
}

/** Whether this checkout's package kept Practice or Pro (endReplacedPlans, "Pro kept"). */
async function wasKept(checkoutId: string): Promise<boolean> {
  const { data, error } = await db()
    .from("webhook_events")
    .select("id")
    .eq("source", KEPT_SOURCE)
    .eq("external_event_id", checkoutId)
    .limit(1);
  if (error) throw new Error(`the kept record could not be read: ${error.message}`);
  return (data ?? []).length > 0;
}

async function record(
  source: string,
  checkoutId: string,
  kind: string,
  payload: Record<string, string | string[]>
) {
  const { error } = await db().from("webhook_events").insert({
    source,
    external_event_id: checkoutId,
    event_type: kind,
    raw_payload: payload,
    processed: true,
    processed_at: new Date().toISOString(),
  });
  // a second writer (the page and the webhook at once) is fine
  if (error && error.code !== "23505")
    throw new Error(`could not record ${kind}: ${error.message}`);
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

/** The package's payment: whether it was refunded (in part) or disputed, and when it was paid
 *  (seconds; null when Stripe does not say). */
async function paymentOf(
  pi: PaidPackage["paymentIntent"]
): Promise<{ takenBack: boolean; paidAt: number | null }> {
  if (!pi) return { takenBack: false, paidAt: null };
  const intent = await stripe.paymentIntents.retrieve(typeof pi === "string" ? pi : pi.id, {
    expand: ["latest_charge"],
  });
  const charge = intent.latest_charge;
  if (!charge || typeof charge === "string") return { takenBack: false, paidAt: null };
  return {
    takenBack: charge.refunded || charge.amount_refunded > 0 || charge.disputed,
    paidAt: charge.created ?? null,
  };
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

/** Cancels each plan that started before the package was paid; one started after it is left running
 *  and the founder is told (under `leftKey`, once). Returns the names of the plans ended. */
async function settle(
  paidId: string,
  paidAt: number,
  rows: Billing[],
  leftKey: string,
  from: From = "webhook"
): Promise<string[]> {
  const ended: string[] = [];
  const left: Billing[] = [];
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
    // a plan started after the payment is the student's new choice: left running, and the founder
    // is told below (it bills beside Private)
    if (sub.created >= paidAt) {
      if (!ENDED.has(sub.status)) left.push(row);
      continue;
    }
    if (!ENDED.has(sub.status)) {
      try {
        await stripe.subscriptions.cancel(row.stripe_subscription_id, {
          cancellation_details: { comment: `Replaced by Private (checkout ${paidId})` },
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
          // after a new SAT date no webhook is sent again: endKeptPlans tells the founder what is true
          if (from === "kept")
            throw new Error(`Stripe would not cancel ${row.stripe_subscription_id}: ${why}`);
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
  if (left.length)
    await alertUntilSent(leftKey, "package-plan-left", {
      subject: "A plan still billing beside Private",
      lines: [
        "A student who holds Private also has a Practice or Pro plan that started after the Private payment, so it was not cancelled.",
        "Private includes everything in it. Cancel it by hand if they did not mean to keep paying.",
        `Checkout ${paidId}. Subscriptions: ${left.map((r) => r.stripe_subscription_id).join(", ")}.`,
      ],
    });
  return ended;
}

/** Who asks for a plan to end: a paid checkout (its webhook or receipt page; a refusal throws so the
 *  webhook is sent again), or endKeptPlans once a later SAT date is saved (no webhook comes again). */
type From = "webhook" | "kept";

/**
 * After a package is confirmed paid and its grant written: ends the student's renewing Practice or
 * Pro plan in Stripe, once per checkout. Returns the names of the plans ended (empty when none, or
 * when it did not apply). Throws when Stripe refuses, so the webhook is retried.
 */
export async function endReplacedPlans(
  studentClerkId: string,
  paid: PaidPackage,
  from: From = "webhook"
): Promise<string[]> {
  if (await alreadyRan(paid.id)) return [];
  if (!(await grantStands(studentClerkId, paid.id))) return [];
  const payment = await paymentOf(paid.paymentIntent);
  if (payment.takenBack) {
    // a kept plan is retried on each portal load (endKeptPlans): a package refunded or disputed ends
    // nothing, so it is settled here for good rather than asked of Stripe on every load
    if (from === "kept") await markRan(paid.id, []);
    return [];
  }
  // "after the purchase" is judged against when it was paid (a checkout can wait a day before it is)
  const paidAt = payment.paidAt ?? paid.created;
  const customer = typeof paid.customer === "string" ? paid.customer : (paid.customer?.id ?? null);
  const rows = await billing(studentClerkId, customer);
  if (!rows.length) {
    await markRan(paid.id, []);
    return [];
  }
  // the package must really give Pro-level access before Pro goes, and keep giving it: a package paid
  // once its SAT date is no longer sold (from midnight Central as the SAT day starts) counts only
  // until noon UTC the next day, so Pro stays (founder ruling via review, 2026-12-08)
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  const sat = await savedSatDate(studentClerkId);
  if (!plan.planIds.includes(paid.planId as PlanId) || (sat !== null && !testDateOpen(sat))) {
    await record(KEPT_SOURCE, paid.id, "plan-kept", { student: studentClerkId });
    await alertUntilSent(`package-no-access:${paid.id}`, "package-no-access", {
      subject: "Private bought, but it gives no access yet: Pro kept",
      lines: [
        "A student bought Private hours, but the package does not count yet (most likely the SAT date on their profile has passed).",
        "Their Practice or Pro plan was NOT cancelled, so they lose nothing. It stays until a later SAT date is set, then ends by itself (when the date is saved, or else the next time they open the portal).",
        `Checkout ${paid.id}. Student ${studentClerkId}. Saved SAT date ${sat ?? "none"}.`,
      ],
    });
    return [];
  }
  const ended = await settle(paid.id, paidAt, rows, `package-plan-left:${paid.id}`, from);
  await markRan(paid.id, ended);
  if (ended.length && paid.paymentIntent) {
    // said on the receipt page too, now that it is true (the emailed receipt went out at payment);
    // to the payer, as on the paid screen
    const byParent = !!paid.buyerId && paid.buyerId !== studentClerkId;
    const name = byParent ? ((await firstNameOf(studentClerkId)) ?? "Your student") : null;
    const pi = typeof paid.paymentIntent === "string" ? paid.paymentIntent : paid.paymentIntent.id;
    await stripe.paymentIntents
      .update(pi, { description: endedLine(ended, name) ?? undefined })
      .catch(() => null);
  }
  return ended;
}

/**
 * A package paid once its SAT date was no longer sold kept Practice or Pro (endReplacedPlans, "Pro
 * kept"). Once a later SAT date is saved it counts again, so that plan ends: from the save itself
 * (save-sat-date.ts), and on each portal load until it has (review of PR 477, 2026-12-08). Cheap when
 * there is nothing to do: one read of the student's packages; Stripe is asked only for a checkout that
 * kept a plan, has not ended it, and counts now. Each checkout is tried on its own, and ends once
 * (markRan). A failure is not thrown: the founder is told, once per student and checkout, and it is
 * tried again on the next load. Returns the names of the plans ended.
 */
export async function endKeptPlans(studentClerkId: string): Promise<string[]> {
  const { data, error } = await db()
    .from("plan_grants")
    .select("plan_id, source_ref")
    .eq("user_id", studentClerkId)
    .eq("source", "purchase")
    .in("plan_id", ["private-10", "private-20"])
    .is("revoked_at", null)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`the packages could not be read: ${error.message}`);
  const grants = ((data ?? []) as { plan_id: string; source_ref: string | null }[]).filter((g) =>
    g.source_ref?.startsWith("cs_")
  ) as { plan_id: string; source_ref: string }[];
  if (!grants.length) return [];
  const ended: string[] = [];
  let counts: Promise<PlanId[] | null> | null = null;
  for (const g of grants) {
    try {
      if (!(await wasKept(g.source_ref)) || (await alreadyRan(g.source_ref))) continue;
      // only once the package counts (a later SAT date saved): until then nothing is asked of Stripe
      counts ??= countingPlans(studentClerkId);
      if (!(await counts)?.includes(g.plan_id as PlanId)) continue;
      const session = await stripe.checkout.sessions.retrieve(g.source_ref).catch((e: unknown) => {
        if (stripeMissing(e)) return null;
        throw e;
      });
      if (!session) {
        // a checkout Stripe does not know (a test row, say) has no plan to end: settled for good, so
        // it is not asked again on every portal load. Only when Stripe was asked in the checkout's own
        // mode: a live checkout looked up with a test key (local development reads the live database)
        // also comes back unknown, and is not this server's to settle
        if (oursToSettle(g.source_ref)) await markRan(g.source_ref, []);
        continue;
      }
      ended.push(
        ...(await endReplacedPlans(
          studentClerkId,
          {
            id: session.id,
            created: session.created,
            planId: g.plan_id,
            paymentIntent: session.payment_intent,
            customer: session.customer,
            buyerId: session.metadata?.buyerId ?? null,
          },
          "kept"
        ))
      );
    } catch (failure) {
      const why = failure instanceof Error ? failure.message : String(failure);
      console.error(`[package] a kept plan did not end (${g.source_ref}): ${why}`);
      await alertUntilSent(`plan-end-retry:${studentClerkId}:${g.source_ref}`, "plan-end-retry", {
        subject: "A kept Pro plan could not be ended automatically",
        lines: [
          "A student who paid for Private after their SAT date had passed kept their Practice or Pro plan. They have now set a later SAT date, so Private counts again and that plan should end, but it could not be ended automatically.",
          "It will be tried again the next time the student opens their portal. To end it now by hand: in Stripe, open the student's Practice or Pro subscription and cancel it immediately, with no refund (Private includes everything in it).",
          `Checkout ${g.source_ref}. Student ${studentClerkId}. ${why}`,
        ],
      }).catch(() => {});
    }
  }
  return ended;
}

/** The plans the student holds that count now, or null while the saved SAT date has passed. */
async function countingPlans(studentClerkId: string): Promise<PlanId[] | null> {
  const sat = await savedSatDate(studentClerkId);
  if (sat !== null && !testDateOpen(sat)) return null;
  return (await getPlan(studentClerkId, undefined, undefined, PAID_ONLY)).planIds;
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

/**
 * A Practice or Pro plan a student claims later (a guest checkout: no account on it until now, so the
 * purchase's own run could not find it). When the student holds Private that counts, the same rule
 * runs on that plan: started before the package was paid, it is cancelled; after, it is left running
 * and the founder is told. Returns the names of the plans ended.
 */
export async function endClaimedPlan(
  studentClerkId: string,
  claimed: { stripe_subscription_id: string; plan_id: string }
): Promise<string[]> {
  if (!REPLACED.has(claimed.plan_id)) return [];
  const { data, error } = await db()
    .from("plan_grants")
    .select("plan_id, source_ref")
    .eq("user_id", studentClerkId)
    .eq("source", "purchase")
    .in("plan_id", ["private-10", "private-20"])
    .is("revoked_at", null)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`the packages could not be read: ${error.message}`);
  const grants = (data ?? []) as { plan_id: string; source_ref: string | null }[];
  if (!grants.length) return [];
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  // the earliest package still standing that counts and was not taken back decides
  for (const g of grants) {
    if (!g.source_ref?.startsWith("cs_") || !plan.planIds.includes(g.plan_id as PlanId)) continue;
    const session = await stripe.checkout.sessions.retrieve(g.source_ref).catch((e: unknown) => {
      if (stripeMissing(e)) return null;
      throw e;
    });
    if (!session) continue;
    const payment = await paymentOf(session.payment_intent);
    if (payment.takenBack) continue;
    return settle(
      session.id,
      payment.paidAt ?? session.created,
      [claimed],
      `package-plan-left:${session.id}:${claimed.stripe_subscription_id}`
    );
  }
  return [];
}

/** What Private the student holds now: a package that counts, and hours bought on the Schedule tab
 *  (private_hour_purchases). Throws when something cannot be read. */
async function privateHeld(studentClerkId: string): Promise<string[]> {
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  const held = plan.planIds.filter((id) => id === "private-10" || id === "private-20").map(nameOf);
  const { data: user, error } = await db()
    .from("users")
    .select("id")
    .eq("clerk_id", studentClerkId)
    .maybeSingle();
  if (error) throw new Error(`the account could not be read: ${error.message}`);
  const id = (user as { id?: string } | null)?.id;
  if (!id) return held;
  const { data: bought, error: hoursError } = await db()
    .from("private_hour_purchases")
    .select("hours")
    .eq("user_id", id);
  if (hoursError) throw new Error(`the Schedule hours could not be read: ${hoursError.message}`);
  const hours = ((bought ?? []) as { hours: number }[]).reduce((t, r) => t + r.hours, 0);
  if (hours > 0) held.push(`${hours} hours bought on the Schedule tab`);
  return held;
}

/**
 * A Cohort seat just paid for a student who already holds Private hours (a package that counts, or
 * hours bought on the Schedule tab): Cohort students cannot have hours (founder, 2026-12-02), and
 * nothing is cancelled by itself (the hours were paid), so the founder is told, once per payment, to
 * sort it out with the family. The alert is recorded before it is sent, so an unsent one shows on the
 * admin portal's Today; when the hours cannot be checked, the founder is told to check by hand. Throws
 * when anything failed, so the webhook retries; a caller that must not block catches it.
 */
export async function alertCohortOverPrivate(studentClerkId: string, ref: string): Promise<void> {
  let held: string[];
  try {
    held = await privateHeld(studentClerkId);
  } catch (error) {
    await alertUntilSent(`cohort-over-private-check:${ref}`, "cohort-over-private", {
      subject: "Cohort paid: check by hand for Private hours",
      lines: [
        "A student just paid for the Cohort, but whether they also hold Private hours could not be checked.",
        "Cohort students cannot have Private hours. Look at their plans and Schedule hours, and if they hold any, ask the family which they want, then refund one.",
        `Payment ${ref}. Student ${studentClerkId}.`,
      ],
    });
    throw error;
  }
  if (!held.length) return;
  await alertUntilSent(`cohort-over-private:${ref}`, "cohort-over-private", {
    subject: "Cohort paid for a student who holds Private hours",
    lines: [
      `A student who holds ${held.join(" and ")} just paid for the Cohort.`,
      "Cohort students cannot have Private hours. Nothing was cancelled or refunded: ask the family which they want, then refund one.",
      `Payment ${ref}.`,
    ],
  });
}
