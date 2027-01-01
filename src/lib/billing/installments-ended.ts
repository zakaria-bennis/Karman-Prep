// ============================================================
// A Cohort installment plan that ends before every installment is paid (founder, 2026-12-17: "Pause
// and email me"): the parent's "Cancel plan" on Stripe's page, a canceled schedule, or Stripe ending
// it after a failed payment. The founder is emailed as soon as it is known; the student's Cohort is
// paused, as a failed installment pauses it (stripe-events.ts, setCohortPaused), once the fortnight
// they paid for runs out. Whether it is early is read from Stripe, never from the event's name
// (rules.ts, installmentsEnd): a plan that ends after its last installment, or a refunded deposit,
// changes nothing. Events can come twice or out of order: each run reads Stripe as it is now, the
// pause is a conditional update and each email is sent once per key. A pause that falls due after
// the last event (an immediate cancel mid-fortnight) is made by the daily job
// (sweepEndedInstallments). Server only.
// ============================================================

import * as Sentry from "@sentry/nextjs";
import { stripe } from "@/lib/integrations/stripe/client";
import { createAdminClient } from "@/lib/supabase/server";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import {
  installmentsEndedText,
  installmentsKeptText,
  installmentsUnreadText,
  money,
} from "./alert-text";
import { alertOnce } from "./alerts";
import { installmentsEnd, type InstallmentsEnd } from "./rules";
import { canceledSeat } from "./seat-canceled";
import { installmentPlan, payerOf, setCohortPaused } from "./stripe-events";

type Plan = NonNullable<Awaited<ReturnType<typeof installmentPlan>>>;

/** The email that says a plan ended early; its key names the subscription and the end. */
const ENDED = "installments-ended";
const keyOf = (subscriptionId: string, endsAt: number) => `${ENDED}:${subscriptionId}:${endsAt}`;
/** A minute's grace: Stripe's own end and our clock can differ by seconds. */
const GRACE = 60;
/** Now, in seconds: Stripe's own time for a plan on a test clock (test mode only; a live plan never
 *  has one), so a test that moves the clock forward sees the pause fall due. */
async function nowFor(plan: Plan): Promise<number> {
  const clock = plan.sub.test_clock;
  if (clock) {
    const id = typeof clock === "string" ? clock : clock.id;
    return (await stripe.testHelpers.testClocks.retrieve(id)).frozen_time;
  }
  return Math.floor(Date.now() / 1000);
}

/** The day a pause falls on, as the founder reads it (Central). */
const dayOf = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "America/Chicago",
  });

/** What Stripe holds for the plan: the installments paid, the newest one, the deposit. Throws when
 *  Stripe cannot be read. */
async function readEnd(
  plan: Plan
): Promise<{ end: InstallmentsEnd; unitAmount: number; depositRefunded: boolean }> {
  const sub = plan.sub;
  const { data: invoices } = await stripe.invoices.list({ subscription: sub.id, limit: 20 });
  // newest first; a draft or a voided invoice is not one the family was asked to pay
  const billed = invoices.filter((i) => ["paid", "open", "uncollectible"].includes(i.status ?? ""));
  const paid = billed.filter((i) => i.status === "paid" && i.amount_paid > 0).length;
  const owed = billed.filter((i) => i.status !== "paid" && i.amount_due > 0).length;
  const latestPaid = !billed[0] || billed[0].status === "paid";
  const session = await stripe.checkout.sessions.retrieve(plan.deposit, {
    expand: ["payment_intent.latest_charge"],
  });
  const pi = session.payment_intent;
  const charge = pi && typeof pi !== "string" ? pi.latest_charge : null;
  const depositRefunded =
    !!charge &&
    typeof charge !== "string" &&
    (charge.refunded || (charge.amount > 0 && charge.amount_refunded >= charge.amount));
  const item = sub.items?.data?.[0];
  return {
    depositRefunded,
    unitAmount: item?.price?.unit_amount ?? MARCH_PROGRAM.installments.amount * 100,
    end: installmentsEnd({
      count: MARCH_PROGRAM.installments.count,
      everyWeeks: MARCH_PROGRAM.installments.everyWeeks,
      paid,
      billed: paid + owed,
      latestPaid,
      periodEnd: item?.current_period_end ?? null,
      status: sub.status,
      cancelAt: sub.cancel_at ?? null,
      cancelAtPeriodEnd: !!sub.cancel_at_period_end,
      endedAt: sub.ended_at ?? null,
      depositRefunded,
    }),
  };
}

/** The student's name for the email: the account's, else the first name typed on the reservation. */
async function studentOf(plan: Plan): Promise<string> {
  const db = createAdminClient();
  if (plan.userId) {
    const { data } = await db
      .from("users")
      .select("first_name, last_name")
      .eq("clerk_id", plan.userId)
      .maybeSingle();
    const name = [data?.first_name, data?.last_name].filter(Boolean).join(" ");
    if (name) return name;
  }
  if (plan.reservationId) {
    const { data } = await db
      .from("seat_reservations")
      .select("student_first_name")
      .eq("id", plan.reservationId)
      .maybeSingle();
    if (data?.student_first_name) return data.student_first_name;
  }
  return "The student";
}

/** The ended-early emails already sent for this plan (their keys). */
async function endedKeys(subscriptionId: string | null, since?: string): Promise<string[]> {
  let q = createAdminClient()
    .from("webhook_events")
    .select("external_event_id")
    .eq("source", "billing-alert")
    .eq("event_type", ENDED);
  q = subscriptionId ? q.like("external_event_id", `${ENDED}:${subscriptionId}:%`) : q;
  if (since) q = q.gte("received_at", since);
  const { data, error } = await q;
  if (error) throw new Error(`ended installment plans could not be read: ${error.message}`);
  return ((data ?? []) as { external_event_id: string }[]).map((r) => r.external_event_id);
}

/** Stripe's "Cancel plan" lets go of the schedule, so a plan reactivated after it has no end and
 *  would bill every fortnight for good. It is given back the schedule's own end: the fortnights from
 *  its start, one per installment (installment-schedule.ts), so it stops after the last one. */
async function keepTheLastDay(plan: Plan) {
  if (plan.sub.schedule) return;
  const { count, everyWeeks } = MARCH_PROGRAM.installments;
  const last = plan.sub.start_date + count * everyWeeks * 7 * 86_400;
  await stripe.subscriptions.update(plan.sub.id, { cancel_at: last, proration_behavior: "none" });
}

/**
 * A Cohort installment subscription changed or ended (customer.subscription.updated or .deleted,
 * or the daily job): the founder is emailed once if it now ends early, and access pauses once the
 * paid time has run out. A cancel undone before then pauses nothing, and the founder hears it was
 * undone. False when it is not an installment plan (the caller goes on as before). Throws only when
 * Stripe cannot say whose plan it is, so the webhook is sent again.
 */
export async function onInstallmentsChange(subscriptionId: string, at?: number): Promise<boolean> {
  const plan = await installmentPlan(subscriptionId);
  if (!plan) return false;
  // the founder canceled the seat in Admin, and its payments with it: nothing to pause, nothing to tell
  if (await canceledSeat(plan.deposit)) return true;
  let read: Awaited<ReturnType<typeof readEnd>>;
  try {
    read = await readEnd(plan);
  } catch (e) {
    // never pause on a guess: the founder is told instead, and the daily job reads it again
    const why = e instanceof Error ? e.message : String(e);
    console.error(`[installments] ${subscriptionId} could not be read: ${why}`);
    if (plan.sub.cancel_at || plan.sub.cancel_at_period_end || plan.sub.status === "canceled")
      await alertOnce(
        `installments-unread:${subscriptionId}:${plan.sub.cancel_at ?? plan.sub.ended_at ?? "end"}`,
        "installments-unread",
        installmentsUnreadText({ subscription: subscriptionId, why })
      );
    return true;
  }
  const { end, unitAmount } = read;
  if (!end.early) {
    // the family undid the cancel (Stripe's "Reactivate plan"): the founder hears it, once per cancel
    const ends = plan.sub.cancel_at || plan.sub.cancel_at_period_end;
    if (plan.sub.status !== "canceled" && !ends) {
      await keepTheLastDay(plan);
      const keys = await endedKeys(plan.sub.id);
      if (keys.length) {
        const text = installmentsKeptText({
          student: await studentOf(plan),
          buyer: await payerOf(plan, null),
        });
        for (const key of keys)
          await alertOnce(`installments-kept:${key}`, "installments-kept", text);
      }
    }
    return true;
  }
  const due = end.pauseAt <= (at ?? (await nowFor(plan))) + GRACE;
  if (due) await setCohortPaused(plan.deposit, true);
  await alertOnce(
    keyOf(plan.sub.id, end.endsAt),
    ENDED,
    installmentsEndedText({
      student: await studentOf(plan),
      unpaid: end.unpaid,
      of: MARCH_PROGRAM.installments.count,
      amount: money(end.unpaid * unitAmount),
      pauseOn: dayOf(end.pauseAt),
      pausedNow: due,
      failed: plan.sub.cancellation_details?.reason === "payment_failed",
      canUndo: plan.sub.status !== "canceled",
      buyer: await payerOf(plan, null),
    })
  );
  return true;
}

/** True when the Cohort must stay off: the founder canceled it, its deposit was refunded in full, or this installment plan ended
 *  early and its paid time is over. A late "paid" event for an older installment (events out of order)
 *  must not turn it back on. */
export async function endedEarly(plan: Plan, at?: number): Promise<boolean> {
  if (await canceledSeat(plan.deposit)) return true;
  const { end, depositRefunded } = await readEnd(plan);
  if (depositRefunded) return true;
  return (
    plan.sub.status === "canceled" &&
    end.early &&
    end.pauseAt <= (at ?? (await nowFor(plan))) + GRACE
  );
}

/** A seat's student has just taken it, and its Cohort plan was written. An installment that failed for
 *  good, or a plan that ended early, before that had no plan to pause, so it is paused now; it comes back
 *  on when the installment is paid, as always (onInstallmentInvoice). Never throws: the seat is claimed
 *  either way, and Sentry hears of it. */
export async function pauseIfUnpaid(deposit: string, customer: string): Promise<void> {
  try {
    const { data } = await stripe.subscriptionSchedules.list({ customer, limit: 20 });
    const made = data.find((s) => s.metadata?.checkout_session === deposit);
    // the payment itself claims the student's own seat, before its installments are scheduled
    const sub = made?.subscription ?? made?.released_subscription;
    const plan = sub ? await installmentPlan(typeof sub === "string" ? sub : sub.id) : null;
    if (!plan) return;
    const { data: invoices } = await stripe.invoices.list({ subscription: plan.sub.id, limit: 20 });
    const newest = invoices.find((i) => ["paid", "open", "uncollectible"].includes(i.status ?? ""));
    // the same as a failed installment's own event (rules.ts, installmentRule)
    const failed =
      !!newest && newest.status !== "paid" && newest.attempted && !newest.next_payment_attempt;
    if (failed || (await endedEarly(plan))) await setCohortPaused(deposit, true);
  } catch (e) {
    Sentry.captureException(e, { tags: { area: "reserve-claim" }, extra: { deposit } });
  }
}

/** How far back the daily job looks for plans that ended early. */
const LOOK_BACK_DAYS = 120;

/** The daily job: every plan the founder was told ended early is read again from Stripe, and
 *  paused once its paid time is over (an immediate cancel has no later event to do it). Returns
 *  how many plans it read. */
export async function sweepEndedInstallments(at?: number): Promise<number> {
  const since = new Date(Date.now() - LOOK_BACK_DAYS * 86_400_000).toISOString();
  const subs = new Set(
    (await endedKeys(null, since))
      .map((key) => key.split(":")[1])
      .filter((id): id is string => !!id?.startsWith("sub_"))
  );
  for (const id of subs)
    await onInstallmentsChange(id, at).catch((e) =>
      console.error(`[installments] ${id} not swept:`, e instanceof Error ? e.message : e)
    );
  return subs.size;
}
