// ============================================================
// What the Stripe webhook does with a payment beyond recording it (founder, 2026-11-29): tells the
// founder about each sale, pauses and resumes the Cohort plan around its installments, takes a plan
// back on a full refund or a failed bank payment, and keeps a school seat's Pro to the
// school's own dates. The decisions are the pure rules in rules.ts; this file reads Stripe and the
// database around them. Every handler is safe to run twice: writes are conditional updates, and each
// alert is sent once per key (alerts.ts). Server only.
// ============================================================

import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { MARCH_PROGRAM, PRIVATE_PACKAGES, PRO_PLAN } from "@/lib/marketing/offer";
import { termLabel } from "@/lib/integrations/stripe/prices";
import { createAdminClient } from "@/lib/supabase/server";
import { HOURS_KIND } from "@/lib/schedule/hours-shared";
import { heldBy } from "./holds";
import { markPaidInFull } from "@/lib/plans/cohort-deposits";
import * as mails from "@/lib/mail/billing";
import { refundTold } from "@/lib/mail/plan-told";
import { appUrl } from "@/lib/reserve/notify";
import { hoursStillPaid } from "@/lib/bookings/rules";
import { testDateOpen } from "@/lib/dates/test-day";
import {
  bankFailedText,
  installmentFailedText,
  installmentPaidText,
  money,
  refundText,
  saleText,
  type Buyer,
} from "./alert-text";
import { alertOnce, buyerOf } from "./alerts";
import { buyerWhat, emailBuyerBankFailed, payAgainUrl } from "./buyer-email";
import {
  bankFailureRule,
  installmentRule,
  refundRule,
  schoolSeatEndsAt,
  type PaidFor,
} from "./rules";

const idOf = (x: string | { id: string } | null | undefined) =>
  typeof x === "string" ? x : (x?.id ?? null);

/** What a plan id and term are called in an alert. */
export function planLabel(planId: string, term?: string | null): string {
  const pkg = PRIVATE_PACKAGES.find((p) => p.id === planId);
  if (pkg) return pkg.name;
  if (planId === "cohort")
    return term === "installments"
      ? `${MARCH_PROGRAM.planName} deposit (${MARCH_PROGRAM.installments.count} installments to follow)`
      : `${MARCH_PROGRAM.planName}, paid in full`;
  if (planId !== PRO_PLAN.id) return planId;
  return `${PRO_PLAN.name}, ${termLabel(term)}`;
}

/** The plans the founder asked to hear about: not the tutor plan, not a school. */
const ALERTED = new Set(["pro", "cohort", "private-10", "private-20"]);

/**
 * A signed-in purchase is paid (a plan, a package, a cohort seat bought on the site): one alert, sent
 * by whichever of the payment page and the webhook sees it first. `bank`: the money arrived from a
 * bank (Stripe's async_payment_succeeded), which is the moment the founder hears of it; `landedAt`:
 * when it arrived (that event's time, in seconds), so a late alert is judged by the money, not by
 * when the alert runs.
 */
export async function alertCheckoutSale(
  session: Stripe.Checkout.Session,
  bank = false,
  landedAt?: number
) {
  const planId = session.metadata?.planId ?? "";
  const userId = session.metadata?.userId ?? null;
  if (!userId || !ALERTED.has(planId) || session.payment_status === "unpaid") return;
  // the parent who paid, when a parent bought for a student
  const buyer = await buyerOf(
    session.metadata?.buyerId ?? userId,
    session.customer_details?.phone ?? null
  );
  await alertOnce(
    `sale:${session.id}`,
    "sale",
    saleText({
      what: planLabel(planId, session.metadata?.term),
      amount: money(session.amount_total ?? 0),
      buyer,
      bank,
      tutor: planId.startsWith("private-"),
      late: await landedLate(session, bank, landedAt),
    })
  );
}

/** A Cohort seat paid from a bank whose money arrived once its SAT day had begun in Central: sent
 *  before the cutoff, landed on or after the SAT date (review follow-up, 2026-12-08). Only a bank
 *  payment can: a card page expires before the SAT day. Judged at `landedAt` (seconds), else now. A
 *  failed read says nothing rather than hold the sale alert. */
async function landedLate(
  session: Stripe.Checkout.Session,
  bank: boolean,
  landedAt?: number
): Promise<boolean> {
  const cohortId = session.metadata?.cohort_id;
  if (!bank || session.metadata?.planId !== "cohort" || !cohortId) return false;
  const { data } = await createAdminClient()
    .from("cohorts")
    .select("sat_date")
    .eq("id", cohortId)
    .maybeSingle()
    .then(
      (r) => r,
      () => ({ data: null })
    );
  const sat = (data as { sat_date?: string | null } | null)?.sat_date ?? null;
  return !!sat && !testDateOpen(sat, landedAt ? landedAt * 1000 : Date.now());
}

// ---------- cohort installments ----------

/** The cohort installment plan a subscription belongs to: the deposit's checkout (which names the
 *  Cohort grant) and who paid, or null when it is some other subscription. */
export async function installmentPlan(subscriptionId: string) {
  const sub = await stripe.subscriptions.retrieve(subscriptionId, { expand: ["schedule"] });
  const schedule = sub.schedule && typeof sub.schedule !== "string" ? sub.schedule : null;
  const meta = { ...(schedule?.metadata ?? {}), ...(sub.metadata ?? {}) };
  if (meta.planId !== "cohort" || !meta.checkout_session) return null;
  return {
    sub,
    deposit: meta.checkout_session,
    userId: meta.userId ?? null,
    reservationId: meta.reservationId ?? null,
  };
}

/** Who to name in an installment alert: the account, else the family on the reservation. */
export async function payerOf(
  plan: { userId: string | null; reservationId: string | null },
  phone: string | null
): Promise<Buyer> {
  if (plan.userId) return buyerOf(plan.userId, phone);
  if (!plan.reservationId) return { name: null, email: null, phone, role: null };
  const { data } = await createAdminClient()
    .from("seat_reservations")
    .select("parent_name, parent_email, parent_phone, filled_by")
    .eq("id", plan.reservationId)
    .maybeSingle();
  return {
    name: data?.parent_name ?? null,
    email: data?.parent_email ?? null,
    phone: data?.parent_phone ?? phone,
    role: data?.filled_by ?? null,
  };
}

/** The seat's own parent link (reserve/types.ts), or null when it cannot be read. */
async function parentTokenOf(reservationId: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("seat_reservations")
    .select("parent_token")
    .eq("id", reservationId)
    .maybeSingle();
  return data?.parent_token ?? null;
}

/** Pauses (revoked_at set) or resumes (cleared) the Cohort grant the deposit gave. Nothing is deleted.
 *  Returns how many grants changed. While a payment for it is disputed it stays off either way, and what is
 *  written says who gives it back: the dispute once settled (its own mark), or the next paid installment. */
export async function setCohortPaused(deposit: string, paused: boolean): Promise<number> {
  const held = await heldBy(deposit);
  if (held) {
    const { error } = await createAdminClient()
      .from("plan_grants")
      .update({ revoked_at: paused ? new Date().toISOString() : held })
      .eq("source", "purchase")
      .eq("plan_id", "cohort")
      .eq("source_ref", deposit);
    if (error) throw error;
    return 0;
  }
  const q = createAdminClient()
    .from("plan_grants")
    .update({ revoked_at: paused ? new Date().toISOString() : null })
    .eq("source", "purchase")
    .eq("plan_id", "cohort")
    .eq("source_ref", deposit);
  const { data, error } = await (
    paused ? q.is("revoked_at", null) : q.not("revoked_at", "is", null)
  ).select("id");
  if (error) throw error;
  return data?.length ?? 0;
}

/** An invoice of the cohort's installment plan was paid (`paid`) or failed. Anything else is ignored. */
export async function onInstallmentInvoice(invoice: Stripe.Invoice, paid: boolean) {
  const subId = idOf(invoice.parent?.subscription_details?.subscription);
  if (!subId) return;
  const plan = await installmentPlan(subId);
  if (!plan) {
    // loaded only here: it leads back to this file
    const { onRenewalInvoice } = await import("./renewals");
    return onRenewalInvoice(invoice, subId, paid);
  }
  const action = installmentRule({ paid, nextAttempt: invoice.next_payment_attempt });
  const buyer = await payerOf(plan, invoice.customer_phone ?? null);
  const amount = money(paid ? invoice.amount_paid : invoice.amount_due);
  if (action === "resume") {
    // a plan that ended early, or whose deposit was refunded, stays off: a late "paid" for an older
    // installment, sent again or out of order, must not turn it back on (installments-ended.ts)
    const { endedEarly } = await import("./installments-ended");
    const resumed = !(await endedEarly(plan)) && (await setCohortPaused(plan.deposit, false)) > 0;
    const { data: invoices } = await stripe.invoices.list({ subscription: subId, status: "paid" });
    // the whole price is in: the seat opens as one paid in full does (plans/cohort-opening.ts)
    if (invoices.filter((i) => i.amount_paid > 0).length >= MARCH_PROGRAM.installments.count)
      await markPaidInFull(plan.deposit);
    await alertOnce(
      `installment-paid:${invoice.id}`,
      "installment",
      installmentPaidText({
        n: Math.max(1, invoices.length),
        of: MARCH_PROGRAM.installments.count,
        amount,
        buyer,
        resumed,
      })
    );
    return;
  }
  if (action === "pause") await setCohortPaused(plan.deposit, true);
  const retryOn =
    action === "wait" && invoice.next_payment_attempt
      ? new Date(invoice.next_payment_attempt * 1000).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          timeZone: "America/Chicago",
        })
      : null;
  await mails.installmentDeclined(invoice, plan, buyer, retryOn);
  await alertOnce(
    `installment-${action}:${invoice.id}:${invoice.attempt_count}`,
    "installment",
    installmentFailedText({ amount, buyer, retryOn })
  );
}

/** A renewing payment is a few days away: a cohort installment's payer is told. */
export async function onUpcomingInvoice(invoice: Stripe.Invoice) {
  const subId = idOf(invoice.parent?.subscription_details?.subscription);
  const plan = subId ? await installmentPlan(subId) : null;
  if (!subId || !plan) return;
  await mails.installmentComing(invoice, plan, await payerOf(plan, null), subId);
}

// ---------- refunds ----------

/** Ends a renewing plan now: cancelled in Stripe (no more payments) and on its row at once. */
export async function endSubscription(subscriptionId: string) {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  if (sub.status !== "canceled" && sub.status !== "incomplete_expired")
    await stripe.subscriptions.cancel(subscriptionId);
  const { error } = await createAdminClient()
    .from("subscriptions")
    .update({ status: "canceled", canceled_at: new Date().toISOString() })
    .eq("stripe_subscription_id", subscriptionId)
    .neq("status", "canceled");
  if (error) throw error;
}

/** Takes back what one checkout gave: its grant, and a reserved seat not yet claimed. False when it gave
 *  nothing: a second payment for a seat or a package that another checkout paid for. */
export async function removeCheckoutGrant(checkoutSessionId: string): Promise<boolean> {
  const db = createAdminClient();
  const { error } = await db
    .from("plan_grants")
    .update({ revoked_at: new Date().toISOString() })
    .eq("source", "purchase")
    .eq("source_ref", checkoutSessionId)
    .is("revoked_at", null);
  if (error) throw error;
  const { error: seatError } = await db
    .from("seat_reservations")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("stripe_checkout_session_id", checkoutSessionId)
    .in("status", ["paid", "placed"]);
  if (seatError) throw seatError;
  // a Pro plan set to end when this seat opened renews again; loaded only here: it leads back to this file
  await (await import("@/lib/checkout/pro-until-cohort")).freeProOf(checkoutSessionId);
  // whether it ever gave anything, not whether this run changed it: Stripe can send a refund twice
  const [grants, seats] = await Promise.all([
    db
      .from("plan_grants")
      .select("id")
      .eq("source", "purchase")
      .eq("source_ref", checkoutSessionId)
      .limit(1),
    db
      .from("seat_reservations")
      .select("id")
      .eq("stripe_checkout_session_id", checkoutSessionId)
      .limit(1),
  ]);
  if (grants.error || seats.error) throw grants.error ?? seats.error;
  return !!grants.data?.length || !!seats.data?.length;
}

/** The student's Private sessions still to come, in Central. Throws when they cannot be read, so the
 *  webhook is retried and the founder's alert never leaves them out. */
export async function sessionsBooked(clerkId: string): Promise<string[]> {
  const db = createAdminClient();
  const { data: user, error: userError } = await db
    .from("users")
    .select("id")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (userError) throw userError;
  if (!user) return [];
  const { data, error } = await db
    .from("bookings")
    .select("scheduled_start")
    .eq("student_id", user.id)
    .eq("plan_tier", "private")
    .eq("status", "scheduled")
    .gt("scheduled_start", new Date().toISOString())
    .order("scheduled_start")
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((b) =>
    new Date(b.scheduled_start).toLocaleString("en-US", {
      timeZone: "America/Chicago",
      weekday: "long",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    })
  );
}

/** Cancels the installments still to come after a refunded deposit. */
export async function stopInstallments(customerId: string | null, depositSession: string) {
  if (!customerId) return;
  const { data } = await stripe.subscriptionSchedules.list({ customer: customerId, limit: 20 });
  for (const s of data) {
    if (s.metadata?.checkout_session !== depositSession) continue;
    // a schedule let go of (Stripe's "Cancel plan") leaves its subscription, which can still bill
    if (s.status === "released") {
      if (s.released_subscription) await endSubscription(s.released_subscription);
    } else if (!["canceled", "completed"].includes(s.status))
      await stripe.subscriptionSchedules.cancel(s.id);
  }
}

/** The parent who pays for a student's Pro (checkout/parent-pay.ts); null when the student does. */
export async function parentOf(
  clerkId: string,
  plan: { customerId: string | null; subscriptionId: string }
): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("users")
    .select("id, email")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  // loaded only here: it leads back to this file
  const { parentPayer } = await import("@/lib/checkout/parent-pay");
  const student = { id: data.id, clerkId, email: data.email };
  return (await parentPayer(student, plan, appUrl()))?.email ?? null;
}

/** What one payment bought, as a refund or a dispute of it needs to know. */
export interface Bought {
  paidFor: PaidFor | "hours";
  /** In the founder's words: "Private 20", "a Cohort installment". */
  what: string;
  planId: string;
  userId: string | null;
  /** The parent who paid for a student's package. */
  buyerId: string | null;
  reservationId: string | null;
  /** A renewing payment's plan in Stripe. */
  subscriptionId: string | null;
  /** The checkout that gave the plan: for a Cohort installment, its deposit's. */
  checkoutSession: string | null;
  /** Private hours bought for students who may have no account: the order (src/lib/private-orders). */
  orderId: string | null;
}

/** Null for a payment that is none of ours. */
export async function boughtWith(pi: Stripe.PaymentIntent): Promise<Bought | null> {
  const meta = pi.metadata ?? {};
  const base = {
    userId: meta.userId ?? null,
    buyerId: meta.buyerId ?? null,
    reservationId: meta.reservationId ?? null,
    subscriptionId: null,
    checkoutSession: null,
    orderId: meta.orderId ?? null,
  };
  if (meta.kind === HOURS_KIND)
    return { ...base, paidFor: "hours", what: "Private hours", planId: "" };
  if (meta.planId) {
    // one payment: a package or a cohort seat (the deposit, or in full)
    const deposit = meta.planId === "cohort" && meta.term === "installments";
    const { data } = await stripe.checkout.sessions.list({ payment_intent: pi.id, limit: 1 });
    return {
      ...base,
      paidFor: meta.planId === "cohort" ? (deposit ? "cohort-deposit" : "cohort") : "package",
      what: meta.orderId
        ? `Private tutoring, ${meta.hours} hours`
        : planLabel(meta.planId, meta.term),
      planId: meta.planId,
      checkoutSession: data[0]?.id ?? null,
    };
  }
  // a renewing payment: Pro, or a cohort installment
  const { data } = await stripe.invoicePayments.list({
    payment: { type: "payment_intent", payment_intent: pi.id },
    limit: 1,
    expand: ["data.invoice"],
  });
  const invoice = data[0]?.invoice;
  const inv = invoice && typeof invoice !== "string" && !invoice.deleted ? invoice : null;
  const subscriptionId = idOf(inv?.parent?.subscription_details?.subscription);
  if (!subscriptionId) return null;
  const about = inv?.parent?.subscription_details?.metadata;
  const installment = await installmentPlan(subscriptionId);
  return {
    ...base,
    paidFor: installment ? "cohort-installment" : "subscription",
    what: installment
      ? `a ${MARCH_PROGRAM.planName} installment`
      : planLabel(about?.planId ?? "", about?.term),
    planId: installment ? "cohort" : (about?.planId ?? ""),
    userId: base.userId ?? installment?.userId ?? about?.userId ?? null,
    subscriptionId,
    checkoutSession: installment?.deposit ?? null,
  };
}

/** A Private order's payer, students and sessions; null for every other payment. Loaded only for one. */
export async function orderOf(orderId: string | null | undefined) {
  if (!orderId) return null;
  const { aboutOrder } = await import("@/lib/private-orders/about");
  return aboutOrder(orderId);
}

/** Who paid, for a refund or a dispute: the family on a reservation, the parent who pays a student's Pro or bought
 *  a package for them, or the student. */
export async function payerFor(bought: Bought, charge: Stripe.Charge): Promise<Buyer> {
  const { paidFor, userId, subscriptionId, reservationId, buyerId } = bought;
  const phone = charge.billing_details?.phone ?? null;
  if (reservationId) return payerOf({ userId: null, reservationId }, null);
  const parent =
    paidFor === "subscription" && userId && subscriptionId
      ? await parentOf(userId, { customerId: idOf(charge.customer), subscriptionId })
      : null;
  return parent
    ? { name: charge.billing_details?.name ?? null, email: parent, phone, role: "parent" }
    : buyerOf(buyerId ?? userId, phone);
}

/** A charge was refunded, in full or in part: the plan is taken back or kept (refundRule), and the
 *  founder is told either way. */
export async function onRefund(charge: Stripe.Charge, before = 0) {
  const piId = idOf(charge.payment_intent);
  if (!piId) return;
  const bought = await boughtWith(await stripe.paymentIntents.retrieve(piId));
  if (!bought) return;
  const { paidFor, what, planId, userId, subscriptionId, checkoutSession } = bought;
  if (paidFor === "hours") return onHoursRefund(charge, piId, userId, before);
  const action = refundRule({ paidFor, amount: charge.amount, refunded: charge.amount_refunded });
  if (action === "end-subscription" && subscriptionId) await endSubscription(subscriptionId);
  const gaveNothing =
    (action === "remove-grant" || action === "remove-grant-and-stop-installments") &&
    !!checkoutSession &&
    !(await removeCheckoutGrant(checkoutSession));
  if (action === "remove-grant-and-stop-installments" && checkoutSession)
    await stopInstallments(idOf(charge.customer), checkoutSession);
  const order = await orderOf(bought.orderId);
  if (order && action !== "keep" && checkoutSession) {
    const { orderRefunded } = await import("@/lib/private-orders/about");
    await orderRefunded(bought.orderId!, checkoutSession);
  }
  const buyer = order?.buyer ?? (await payerFor(bought, charge));
  /** Whose accounts it was taken from. */
  const holders = order?.accounts ?? (userId ? [userId] : []);
  await alertOnce(
    `refund:${charge.id}:${charge.amount_refunded}`,
    "refund",
    refundText({
      what,
      paid: money(charge.amount),
      refunded: money(charge.amount_refunded),
      buyer,
      removed: action !== "keep",
      ...(gaveNothing
        ? {
            effect:
              order?.paidBy && order.paidBy === checkoutSession
                ? "No student had these hours from this payment, so nothing was taken back. An invitation to them gives nothing now."
                : "Nothing on the account came from this payment, so nothing was taken back.",
          }
        : {}),
      // the package is gone but its sessions are not: whether they happen is the founder's to decide
      booked:
        paidFor === "package" && action === "remove-grant" && !gaveNothing
          ? order
            ? await order.booked()
            : userId
              ? await sessionsBooked(userId)
              : []
          : [],
      students: order?.students,
    })
  );
  await mails.refunded(charge, before, buyerWhat(planId), buyer);
  // a Pro that ends has an email of its own (mail/billing.ts planEnded)
  if (action !== "keep" && !gaveNothing && paidFor !== "subscription")
    for (const clerkId of holders)
      await refundTold({
        charge: charge.id,
        what: buyerWhat(planId),
        cohort: paidFor !== "package",
        clerkId,
        payer: buyer,
      });
}

/** Extra hours bought on the Schedule, refunded in full or in part: only the hours still paid for
 *  count from now on (bookings/state.ts), and the founder is told. Keeps Stripe's running total, so a
 *  second refund or a repeated event lands on the same number. Throws when it cannot be kept, so the
 *  webhook is retried. */
async function onHoursRefund(
  charge: Stripe.Charge,
  piId: string,
  userId: string | null,
  before: number
) {
  const { data, error } = await createAdminClient()
    .from("private_hour_purchases")
    .update({ refunded_cents: charge.amount_refunded })
    .eq("stripe_payment_intent_id", piId)
    .select("hours, amount_cents");
  if (error) throw new Error(`the hours refund could not be kept: ${error.message}`);
  const row = (data ?? [])[0] as { hours: number; amount_cents: number } | undefined;
  const left = row
    ? hoursStillPaid({
        hours: row.hours,
        amountCents: row.amount_cents,
        refundedCents: charge.amount_refunded,
      })
    : null;
  const buyer = await buyerOf(userId, charge.billing_details?.phone ?? null);
  await alertOnce(
    `refund:${charge.id}:${charge.amount_refunded}`,
    "refund",
    refundText({
      what: "Private hours",
      paid: money(charge.amount),
      refunded: money(charge.amount_refunded),
      buyer,
      removed: left === 0,
      effect:
        left === null
          ? "No record of these hours was found, so nothing changed on the account. Check Admin, Private."
          : `${left} of ${row!.hours} hours still count on the account.`,
    })
  );
  await mails.refunded(charge, before, "private hours", buyer);
}

// ---------- a bank payment that failed ----------

/** The payment page of a Private order (src/lib/private-orders), loaded only for one. */
async function orderPage(orderId: string | undefined): Promise<string | null> {
  if (!orderId) return null;
  const { orderById, payPageOf } = await import("@/lib/private-orders/store");
  const order = await orderById(orderId);
  return order && payPageOf(order);
}

/** A checkout paid from a bank whose money never arrived (checkout.session.async_payment_failed). */
export async function onBankPaymentFailed(session: Stripe.Checkout.Session) {
  // the one-tap buttons' checkout and the old guest flow never use a bank
  if (session.metadata?.guest === "1") return;
  const mode = session.mode === "subscription" ? "subscription" : "payment";
  const action = bankFailureRule(mode);
  const subId = idOf(session.subscription);
  if (action === "end-subscription" && subId) await endSubscription(subId);
  const planId = session.metadata?.planId ?? "";
  const seatId = session.metadata?.reservationId;
  const buyer = seatId
    ? await payerOf({ userId: null, reservationId: seatId }, null)
    : ((await orderOf(session.metadata?.orderId))?.buyer ??
      (await buyerOf(
        session.metadata?.userId ?? session.metadata?.buyerId ?? null,
        session.customer_details?.phone ?? null
      )));
  const ended = action === "end-subscription" && !!subId;
  await alertOnce(
    `bank-failed:${session.id}`,
    "bank-failed",
    bankFailedText({
      what: planLabel(planId, session.metadata?.term),
      amount: money(session.amount_total ?? 0),
      buyer,
      ended,
    })
  );
  // and the person who paid, once, with the way back to pay again
  await emailBuyerBankFailed({
    checkoutSessionId: session.id,
    to: buyer.email ?? session.customer_details?.email ?? null,
    props: {
      what: buyerWhat(planId),
      amount: money(session.amount_total ?? 0),
      url: payAgainUrl({
        checkoutSessionId: session.id,
        page: await orderPage(session.metadata?.orderId),
        seat: seatId ? { id: seatId, parentToken: await parentTokenOf(seatId) } : null,
      }),
      paused: ended ? buyerWhat(planId) : null,
    },
  });
}

// ---------- schools ----------

/** schools.billing_status for a renewal subscription's Stripe status. */
export function schoolBillingStatus(status: Stripe.Subscription.Status): string {
  if (status === "trialing") return "renewal_set";
  if (status === "active" || status === "past_due") return status;
  return "canceled";
}

/** A school's renewal subscription changed: its status is kept on the school, and every seat's
 *  Pro is set to end when the school's paid time does (schoolSeatEndsAt). */
export async function onSchoolSubscription(sent: Stripe.Subscription): Promise<boolean> {
  const schoolId = sent.metadata?.school_id;
  if (!schoolId) return false;
  // the renewal as it is now, not as this event saw it: events arrive out of order
  const sub = await stripe.subscriptions.retrieve(sent.id);
  // the school tables are not in the generated types yet (as in src/lib/school); loaded only here,
  // as src/lib/reserve does, since it is marked server-only
  const { untypedAdmin } = await import("@/lib/school/db");
  const db = untypedAdmin();
  const { data: school, error } = await db
    .from("schools")
    .select("id, free_until, stripe_subscription_id")
    .eq("id", schoolId)
    .maybeSingle();
  if (error) throw error;
  if (!school) return true;
  // an earlier renewal that ended says nothing about the one the school has now
  const status = schoolBillingStatus(sub.status);
  if (status === "canceled" && school.stripe_subscription_id !== sub.id) return true;
  const periodEnd = sub.items?.data?.[0]?.current_period_end;
  const endsAt = schoolSeatEndsAt({
    freeUntil: school.free_until as string,
    renewal: {
      status: sub.status,
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    },
  });
  const { error: schoolError } = await db
    .from("schools")
    .update({
      billing_status: status,
      stripe_subscription_id: sub.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", schoolId);
  if (schoolError) throw schoolError;
  const now = new Date().toISOString();
  const seats = (expires_at: string) =>
    db
      .from("plan_grants")
      .update({ expires_at })
      .eq("source", "school")
      .eq("source_ref", schoolId)
      .is("revoked_at", null);
  // time already over ends now, never back at the free year's end: a student's Free questions count from
  // the day their school's time really ended (plans/free-start.ts). One that had ended keeps its day.
  const over = Date.parse(endsAt) <= Date.parse(now);
  const { error: grantError } = await (over ? seats(now).gt("expires_at", now) : seats(endsAt));
  if (grantError) throw grantError;
  return true;
}
