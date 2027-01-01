import "server-only";
/*
 * Nobody holds a Cohort seat and Private hours at once (founder, 2026-12-29): "Students who are cohorts
 * cannot purchase private hours, and private students must use all their credits before they join a
 * cohort." His two halves of it, and what a purchase does to Pro:
 *
 * 1. "Cohort students cannot buy one-on-one hours" (2026-12-02). A student on the Cohort now (cohort-now.ts) is
 *    refused a package and extra hours at every step: checkout start, the payment page, the
 *    Schedule's hours, the guest claim and the webhook; the screens use the same check to hide the
 *    offer.
 * 2. A student with hours still to use (private-hours.ts; a session booked for later counts) is refused
 *    a seat and its deposit before any payment: Reserve and its payment page, the pay button of a page
 *    left open, a parent paying for a connected student (reserve/hours-first.ts), and the in-app seat
 *    (start-checkout.ts). A seat already paid is never refused, canceled or refunded by itself, nor are
 *    its installments: when a payment turns out to be for such a student, the founder is told
 *    (alertCohortOverPrivate).
 * 3. "As soon as they get Private, they are auto-canceled from Pro. Make sure that's seamless so they
 *    don't lose Pro features." The same holds for a Cohort seat (billing test, 2026-12-17: the Cohort
 *    includes "Everything in Pro", offer.ts, so billing both is double billing). Once a package is confirmed paid and its grant written, the student's
 *    renewing Pro plan is cancelled in Stripe at once (`endReplacedPlans`). It runs once
 *    per checkout, never before the payment, and never when it would leave the student worse off:
 *    - only a plan that started before the payment; one started after it is left running and the
 *      founder is told (it bills beside Private);
 *    - not when the grant is revoked or the payment refunded or disputed;
 *    - not when the package does not count on the account yet; the founder is told instead, and a
 *      plan kept that way ends once the package counts (endKeptPlans), at the student's next portal
 *      load. A package paid after its SAT counts at once: hours never end with an SAT (founder,
 *      2026-12-17);
 *    - not when a Cohort deposit's seat has not opened yet (founder, 2026-12-28): the plan is set to end
 *      that day (pro-until-cohort.ts).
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
import { createAdminClient } from "@/lib/supabase/server";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { YEAR_PRO, YEAR_UNPAID } from "@/lib/plans/opening-words";
import { alertUntilSent } from "@/lib/billing/alerts";
import { notAtStripe } from "@/lib/billing/rules";
import { stripeKeyMode } from "@/lib/integrations/key-mode";
import { hoursText } from "@/lib/bookings/rules";
import { hoursToUse, type HoursToUse } from "./private-hours";
import { syncProWithCohort } from "./pro-until-cohort";
import { BILLING, ENDED, ENDS_WITH_COHORT, REPLACED } from "./renewing";

export { boughtCohort, holdsCohort } from "./cohort-now";

/** What was bought that includes all of Pro, as the alerts and the payer's lines call it. */
const boughtName = (planId: string) => (planId === "cohort" ? "the Cohort" : "Private");

/** Whether buying this plan ends a running Pro plan: a Private package, or a Cohort seat
 *  (offer.ts: the Cohort includes "Everything in Pro", so billing both is double billing). */
export const replacesRenewing = (planId: string) =>
  planId === "cohort" || planId === "private-10" || planId === "private-20";
/** An environment without SITE_PASSWORD: getPlan reads only what was paid or granted. */
const PAID_ONLY = {} as const;
/** The record that a checkout's cancel has run (webhook_events, unique per source and key). */
const DONE_SOURCE = "package-plan-end";
/** The record that a checkout's package kept Pro because it gave no access yet. */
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

/** The student's renewing Pro plans that bill, in our records and in Stripe (a plan whose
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
        if (notAtStripe(e)) return [] as Stripe.Subscription[];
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
export function endedLine(
  names: readonly string[],
  student: string | null = null,
  planId = "private-10"
): string | null {
  if (!names.length) return null;
  const whose = student ? `${student}'s` : "Your";
  return `${whose} ${names.join(" and ")} plan has ended, so it isn't billed again. ${capital(boughtName(planId))} includes everything in it.`;
}

/** The names of the student's Pro plans that bill. `until`: leaves out one that ends by itself before that day.
 *  Throws when they cannot be read. */
export async function billedPlanNames(studentClerkId: string, until?: Date): Promise<string[]> {
  const { data, error } = await db()
    .from("subscriptions")
    .select("plan_id, status, billing_term, cancel_at_period_end, current_period_end")
    .eq("user_id", studentClerkId);
  if (error) throw new Error(`subscriptions could not be read: ${error.message}`);
  const over = (r: { cancel_at_period_end?: boolean | null; current_period_end?: string | null }) =>
    !!until &&
    !!r.cancel_at_period_end &&
    !!r.current_period_end &&
    new Date(r.current_period_end) < until;
  return [
    ...new Set(
      (
        (data ?? []) as {
          plan_id: string;
          status: string;
          billing_term?: string | null;
          cancel_at_period_end?: boolean | null;
          current_period_end?: string | null;
        }[]
      )
        .filter((r) => !over(r) && BILLING.includes(r.status) && REPLACED.has(r.plan_id))
        .map((r) =>
          r.billing_term !== "year"
            ? nameOf(r.plan_id)
            : until && r.status === "trialing"
              ? YEAR_UNPAID
              : YEAR_PRO
        )
    ),
  ];
}

/** Said before paying for a package or a Cohort seat while a Pro plan bills: that plan
 *  ends once this is paid (or `when`, for a seat a parent reserves: once the student takes it).
 *  Null when none bills, or for anything else. Said to the payer, as endedLine. Throws when the
 *  plans cannot be read. A deposit whose seat opens later has its own line (deposit-line.ts). */
export async function endsOnPaymentLine(
  studentClerkId: string,
  planId: string,
  student: string | null = null,
  when = "once this is paid"
): Promise<string | null> {
  if (!replacesRenewing(planId)) return null;
  const names = await billedPlanNames(studentClerkId);
  if (!names.length) return null;
  const whose = student ? `${student}'s` : "Your";
  // the founder, 2026-12-17: unused time on the plan that ends is not refunded, said before paying
  const left =
    names.length > 1
      ? "Any time left on them isn't refunded."
      : "Any time left on it isn't refunded.";
  return `${whose} ${names.join(" and ")} ${names.length > 1 ? "plans end" : "plan ends"} ${when}, so ${names.length > 1 ? "they aren't" : "it isn't"} billed again. ${capital(boughtName(planId))} includes everything in ${names.length > 1 ? "them" : "it"}. ${left}`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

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

/** Whether this checkout's package kept Pro (endReplacedPlans, "Pro kept"). */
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
): Promise<{ takenBack: boolean; paidAt: number | null; description: string | null }> {
  if (!pi) return { takenBack: false, paidAt: null, description: null };
  const intent = await stripe.paymentIntents.retrieve(typeof pi === "string" ? pi : pi.id, {
    expand: ["latest_charge"],
  });
  const description = intent.description?.trim() || null;
  const charge = intent.latest_charge;
  if (!charge || typeof charge === "string") return { takenBack: false, paidAt: null, description };
  return {
    takenBack: charge.refunded || charge.amount_refunded > 0 || charge.disputed,
    paidAt: charge.created ?? null,
    description,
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
  from: From = "webhook",
  bought = "Private"
): Promise<string[]> {
  const ended: string[] = [];
  const left: Billing[] = [];
  for (const row of rows) {
    let sub: Stripe.Subscription | null = null;
    try {
      sub = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
    } catch (error) {
      // Stripe does not know it (a test-mode row, a deleted plan): it bills no one
      if (!notAtStripe(error)) throw error;
      await markEnded(row);
      continue;
    }
    // a plan started after the payment is the student's new choice: left running, and the founder
    // is told below (it bills beside Private), unless it was set to end with this seat
    if (sub.created >= paidAt && !sub.metadata?.[ENDS_WITH_COHORT]) {
      if (!ENDED.has(sub.status)) left.push(row);
      continue;
    }
    if (!ENDED.has(sub.status)) {
      try {
        await stripe.subscriptions.cancel(row.stripe_subscription_id, {
          cancellation_details: { comment: `Replaced by ${bought} (checkout ${paidId})` },
        });
      } catch (error) {
        // the page and the webhook can both get here at once: the other one's cancel won
        const now = await stripe.subscriptions
          .retrieve(row.stripe_subscription_id)
          .then((s) => s.status)
          .catch((e: unknown) => (notAtStripe(e) ? "canceled" : null));
        if (!now || !ENDED.has(now)) {
          const why = error instanceof Error ? error.message : String(error);
          console.error(`[package] could not cancel ${row.stripe_subscription_id}: ${why}`);
          // the caller tells the founder, after its last try only (review of PR 406): the webhook's
          // endPlanOrAlert, a guest claim's endLater, endKeptPlans; the payment page leaves it to
          // the webhook. One email here would go out even when a retry then succeeds.
          if (from === "kept")
            throw new Error(`Stripe would not cancel ${row.stripe_subscription_id}: ${why}`);
          throw error;
        }
      }
    }
    await markEnded(row);
    ended.push(nameOf(row.plan_id));
  }
  if (left.length)
    await alertUntilSent(leftKey, "package-plan-left", {
      subject: `A plan still billing beside ${bought}`,
      lines: [
        `A student who holds ${bought} also has a Pro plan that started after the ${bought} payment, so it was not cancelled.`,
        `${capital(bought)} includes everything in it. Cancel it by hand if they did not mean to keep paying.`,
        `Checkout ${paidId}. Subscriptions: ${left.map((r) => r.stripe_subscription_id).join(", ")}.`,
      ],
    });
  return ended;
}

/** Who asks for a plan to end: a paid checkout (its webhook or receipt page; a refusal throws so the
 *  webhook is sent again), or endKeptPlans once a later SAT date is saved (no webhook comes again). */
type From = "webhook" | "kept";

/**
 * After a package is confirmed paid and its grant written: ends the student's renewing Pro
 * plan in Stripe, once per checkout. Returns the names of the plans ended (empty when none, or
 * when it did not apply). Throws when Stripe refuses, so the webhook is retried.
 */
export async function endReplacedPlans(
  studentClerkId: string,
  paid: PaidPackage,
  from: From = "webhook"
): Promise<string[]> {
  if (!replacesRenewing(paid.planId)) return [];
  const bought = boughtName(paid.planId);
  if (await alreadyRan(paid.id)) return [];
  if (!(await grantStands(studentClerkId, paid.id))) return [];
  const payment = await paymentOf(paid.paymentIntent);
  if (payment.takenBack) {
    // a kept plan is retried on each portal load (endKeptPlans): a package refunded or disputed ends
    // nothing, so it is settled here for good rather than asked of Stripe on every load
    if (from === "kept") await markRan(paid.id, []);
    return [];
  }
  // a Cohort seat that opens later: Pro goes on until then, and a plan still on ends as a kept one does
  if (paid.planId === "cohort") {
    const seat = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
    if (seat.cohortOpens)
      await record(KEPT_SOURCE, paid.id, "plan-kept", { student: studentClerkId });
    // for a seat open now, its moment is kept before the plan ends
    await syncProWithCohort(studentClerkId);
    if (seat.cohortOpens) return [];
  }
  // "after the purchase" is judged against when it was paid (a checkout can wait a day before it is)
  const paidAt = payment.paidAt ?? paid.created;
  const customer = typeof paid.customer === "string" ? paid.customer : (paid.customer?.id ?? null);
  const rows = await billing(studentClerkId, customer);
  if (!rows.length) {
    await markRan(paid.id, []);
    return [];
  }
  // the package must really give Pro-level access before Pro goes. Its hours never end with an SAT
  // while any are not yet held (founder, 2026-12-17), so a package paid on or after its SAT day is an
  // ordinary package too: Pro ends, so the student never pays twice
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  if (!plan.planIds.includes(paid.planId as PlanId)) {
    await record(KEPT_SOURCE, paid.id, "plan-kept", { student: studentClerkId });
    await alertUntilSent(`package-no-access:${paid.id}`, "package-no-access", {
      subject: `${capital(bought)} bought, but it gives no access yet: Pro kept`,
      lines: [
        `A student bought ${bought}, but it does not count on their account yet (its plan read came back without it).`,
        "Their Pro plan was NOT cancelled, so they lose nothing. It ends by itself once the package counts, the next time they open the portal.",
        `Checkout ${paid.id}. Student ${studentClerkId}.`,
      ],
    });
    return [];
  }
  const ended = await settle(paid.id, paidAt, rows, `package-plan-left:${paid.id}`, from, bought);
  await markRan(paid.id, ended);
  if (ended.length && paid.paymentIntent) {
    // said on the receipt page too, now that it is true (the emailed receipt went out at payment);
    // to the payer, as on the paid screen
    const byParent = !!paid.buyerId && paid.buyerId !== studentClerkId;
    const name = byParent ? ((await firstNameOf(studentClerkId)) ?? "Your student") : null;
    const pi = typeof paid.paymentIntent === "string" ? paid.paymentIntent : paid.paymentIntent.id;
    await stripe.paymentIntents
      // the receipt keeps what it already said ("Karman Cohort, deposit"), then the plan that ended
      .update(pi, {
        description: `${(payment.description ?? PLAN_NAMES[paid.planId as PlanId] ?? bought).replace(/\.$/, "")}. ${endedLine(ended, name, paid.planId)}`,
      })
      .catch(() => null);
  }
  return ended;
}

/**
 * A package that did not count when it was paid kept Pro (endReplacedPlans, "Pro kept").
 * Once it counts, that plan ends: from a date save (save-sat-date.ts), and on each portal load until
 * it has (review of PR 477, 2026-12-08). Cheap when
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
    .in("plan_id", ["private-10", "private-20", "cohort"])
    .is("revoked_at", null)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`the packages could not be read: ${error.message}`);
  const grants = ((data ?? []) as { plan_id: string; source_ref: string | null }[]).filter((g) =>
    g.source_ref?.startsWith("cs_")
  ) as { plan_id: string; source_ref: string }[];
  if (!grants.length) return [];
  const ended: string[] = [];
  let counts: Promise<PlanId[]> | null = null;
  for (const g of grants) {
    try {
      if (!(await wasKept(g.source_ref)) || (await alreadyRan(g.source_ref))) continue;
      // only once the package counts: until then nothing is asked of Stripe
      counts ??= getPlan(studentClerkId, undefined, undefined, PAID_ONLY).then((p) => p.planIds);
      if (!(await counts).includes(g.plan_id as PlanId)) continue;
      const session = await stripe.checkout.sessions.retrieve(g.source_ref).catch((e: unknown) => {
        if (notAtStripe(e)) return null;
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
          "A student's Private package or Cohort seat did not count when it was paid, so they kept their Pro plan. It counts now, so that plan should end, but it could not be ended automatically.",
          "It will be tried again the next time the student opens their portal. To end it now by hand: in Stripe, open the student's Pro subscription and cancel it immediately, with no refund (Private and the Cohort include everything in it).",
          `Checkout ${g.source_ref}. Student ${studentClerkId}. ${why}`,
        ],
      }).catch(() => {});
    }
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

/**
 * A Pro plan a student claims later (a guest checkout: no account on it until now, so the
 * purchase's own run could not find it). When the student holds Private or the Cohort that counts, the same rule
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
    .in("plan_id", ["private-10", "private-20", "cohort"])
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
      if (notAtStripe(e)) return null;
      throw e;
    });
    if (!session) continue;
    const payment = await paymentOf(session.payment_intent);
    if (payment.takenBack) continue;
    return settle(
      session.id,
      payment.paidAt ?? session.created,
      [claimed],
      `package-plan-left:${session.id}:${claimed.stripe_subscription_id}`,
      "webhook",
      boughtName(g.plan_id)
    );
  }
  return [];
}

/**
 * A Cohort seat just paid for a student who still has Private hours to use (private-hours.ts). It is
 * refused before payment, so this is a payment the student could not be known from: nothing is cancelled by itself (the hours were paid), so the founder is told, once per payment, to
 * sort it out with the family. The alert is recorded before it is sent, so an unsent one shows on the
 * admin portal's Today; when the hours cannot be checked, the founder is told to check by hand. Throws
 * when anything failed, so the webhook retries; a caller that must not block catches it.
 */
export async function alertCohortOverPrivate(studentClerkId: string, ref: string): Promise<void> {
  let held: HoursToUse | null;
  try {
    held = await hoursToUse(studentClerkId);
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
  if (!held) return;
  await alertUntilSent(`cohort-over-private:${ref}`, "cohort-over-private", {
    subject: "Cohort paid for a student who holds Private hours",
    lines: [
      `A student with ${hoursText(held.total)} Private hours still to use just paid for the Cohort.`,
      "Cohort students cannot have Private hours. Nothing was cancelled or refunded: ask the family which they want, then refund one.",
      `Payment ${ref}.`,
    ],
  });
}

/**
 * A Cohort seat reserved and paid before the account held it, now claimed by an account that may
 * already pay for Pro: that plan ends as on any Cohort purchase (endReplacedPlans, with
 * the seat's checkout). Never throws: the claim goes on, and a cancel Stripe refuses has already
 * told the founder.
 */
export async function endPlansForSeat(
  studentClerkId: string,
  checkoutId: string | null
): Promise<void> {
  if (!checkoutId?.startsWith("cs_")) return;
  try {
    const session = await stripe.checkout.sessions.retrieve(checkoutId);
    await endPlanOrAlert(studentClerkId, {
      id: session.id,
      created: session.created,
      planId: "cohort",
      paymentIntent: session.payment_intent,
      customer: session.customer,
      buyerId: null,
    });
  } catch (e) {
    console.error("[package] a plan did not end after a seat was claimed", e);
  }
}

/** A short Stripe hiccup (connection, rate limit, Stripe's own 5xx), worth another try. */
function brief(e: unknown): boolean {
  const err = e as { type?: string; statusCode?: number } | null;
  return (
    err?.type === "StripeConnectionError" ||
    err?.type === "StripeRateLimitError" ||
    err?.type === "StripeAPIError" ||
    (typeof err?.statusCode === "number" && (err.statusCode === 429 || err.statusCode >= 500))
  );
}

/** Waits between tries: 0.5 s, then 1.5 s (swapped in tests). */
export const retryWait = { ms: (n: number): number => (n === 1 ? 500 : 1500) };

/** Ends the plan a paid package or Cohort seat replaces (endReplacedPlans). A failure tells the
 *  founder, once, and is not thrown, so it never holds up the payment's other steps (review of PR
 *  406, 2026-12-17); the plan is then ended by hand. Only an alert that cannot be sent throws, so
 *  the webhook comes again (every step before it is safe twice). */
export async function endPlanOrAlert(studentClerkId: string, paid: PaidPackage): Promise<void> {
  try {
    // a short Stripe error is tried again (three tries in all) before the founder is told; a run
    // that got through checks what is already done (alreadyRan), so a retry never ends twice
    for (let n = 1; ; n++) {
      try {
        await endReplacedPlans(studentClerkId, paid);
        break;
      } catch (e) {
        if (n >= 3 || !brief(e)) throw e;
        await new Promise((done) => setTimeout(done, retryWait.ms(n)));
      }
    }
  } catch (e) {
    console.error(`[package] plan not ended for ${paid.id}:`, e instanceof Error ? e.message : e);
    const bought = boughtName(paid.planId);
    await alertUntilSent(`end-plan-failed:${paid.id}`, "end-plan-failed", {
      subject: `${capital(bought)} paid, but the student's Pro plan did not end`,
      lines: [
        `The payment went through and ${bought} is open, but ending their renewing plan failed.`,
        "Cancel it in Stripe so they are not billed twice.",
        `Checkout ${paid.id}. Student ${studentClerkId}.`,
      ],
    });
  }
}
