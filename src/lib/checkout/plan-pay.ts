// A renewing plan (Pro) paid on our own page, /checkout/pay (founder, 2026-11-26: the same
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
import { bankFailed, notAtStripe } from "@/lib/billing/rules";
import { alertCheckoutSale } from "@/lib/billing/stripe-events";
import { moneyWentBack } from "@/lib/billing/given-back";
import { alertUntilSent } from "@/lib/billing/alerts";
import { nextPayment } from "@/lib/billing/next-payment";
import { oneTrialPerCard, trialOutcome } from "@/lib/billing/one-trial";
import { endSecondTrial } from "@/lib/billing/two-pro";
import { endYearPlan } from "@/lib/billing/year-plan";
import {
  endReplacedPlans,
  endsOnPaymentLine,
  endedLine,
  firstNameOf,
  holdsCohort,
  packageSaleEndsFor,
  paidInTime,
} from "@/lib/checkout/package-rules";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { givenProLine, proBesideSeatLine } from "@/lib/checkout/deposit-line";
import { connectedStudents } from "@/lib/checkout/for-student";
import type { UntypedAdmin } from "@/lib/school/db";
import { closeOthersHours } from "@/lib/checkout/family-hours";
import { hoursJustAdded } from "@/lib/checkout/hours-twice";
import { justAddedLine } from "@/lib/checkout/package-words";
import { tutorOf } from "@/lib/chat/extras";
import { closeOpenRenewals, openCheckout } from "@/lib/checkout/one-checkout";
import { recordPurchaseGrant } from "@/lib/plans";
import { pageExpiry, saleDatePassed } from "@/lib/checkout/sale-window";
import type { CheckoutNotice } from "@/lib/checkout/notices";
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

/** Why a finished checkout gives nothing: a package that adds no hours, or a plan whose first payment was
 *  refused (notices.ts). */
export type Refusal = Extract<
  CheckoutNotice,
  "cohort-refund" | "payment-returned" | "trial-unpaid" | "second-pro"
>;

/** A plan sold with free days: they run, or its card had them before and paid (billing/one-trial.ts). */
type TrialSaid = "running" | "charged";

export type PlanPayment =
  | {
      state: "open";
      clientSecret: string;
      /** The checkout behind the one-tap buttons, or "" when it could not be made. */
      tapSecret: string;
      /** The checkout behind the one-tap buttons, null when there are none. */
      tapId: string | null;
      spec: StripePriceSpec;
      /** The buyer's email and mobile number as Stripe holds them, shown on the page. */
      email: string;
      phone: string;
      /** A package ends the student's Pro plan once paid: said before they pay. */
      ends: string | null;
      /** Pro beside a Cohort seat that has not opened yet: it ends the day the seat opens. */
      beforeSeat?: boolean;
      /** Free days before the first payment (a first Pro plan), else 0: the page says $0 today. */
      trialDays: number;
      /** A package: whom the hours are for. */
      hours?: PackageFor;
      /** Hours were just added for the same student: said before they pay, and how many times that had happened
       *  when the page was made (stillPayable). */
      added?: string | null;
      purchases?: number;
    }
  /** "clearing": paid from a bank, which takes a few days to arrive. The plan is on meanwhile. */
  | {
      state: "paid" | "clearing";
      spec: StripePriceSpec;
      /** The mobile number given with the payment, "" when Stripe has none. */
      phone: string;
      /** The plan began with free days: nothing was charged. */
      trialDays?: number;
      trial?: TrialSaid;
      /** In the free days: the first payment, less any code, and its day. */
      first?: { first: string; at: number; seat: boolean };
      /** What was paid, in cents. */
      paid?: number;
      hours?: PackageFor;
      /** A package that ended the student's Pro plan: the line saying so, else null. */
      ended?: string | null;
      /** A package paid after the SAT day began: the page shows a plain receipt in place of the
       *  welcome, and says nothing about hours (they count once the next SAT date is set). */
      late?: boolean;
    }
  /** The checkout ran out before it was paid (Stripe keeps one for a day): a new one is opened.
   *  "failed": it was paid from a bank whose money never arrived; a new one is opened, saying so. */
  | { state: "gone" | "failed"; spec: StripePriceSpec }
  /** A package this student may not have: not opened. The buyer goes back to `back`, told why. */
  | { state: "closed"; spec: StripePriceSpec; said: CheckoutNotice | null; back: string }
  /** Stripe could not be asked. The buyer may have just paid, so they are never sent to buy again. */
  | { state: "trouble" }
  /** Finished, and nothing given: `said` is why. */
  | { state: "refused"; spec: StripePriceSpec; said: Refusal };

/** Whom a package's hours are for: the student's first name when someone else pays (else null), and whether they
 *  have a tutor already. */
export interface PackageFor {
  student: string | null;
  tutored: boolean;
  /** The same child's Account, for a parent with more than one. */
  back?: string;
}

async function packageFor(
  session: Stripe.Checkout.Session,
  userId: string
): Promise<PackageFor | undefined> {
  if (session.mode !== "payment") return undefined;
  const clerkId = session.metadata?.userId ?? userId;
  const own = clerkId === userId;
  const [name, id] = await Promise.all([
    own ? null : firstNameOf(clerkId).catch(() => null),
    rowIdOf(clerkId).catch(() => null),
  ]);
  return {
    student: own ? null : (name ?? "your student"),
    tutored: id ? !!(await tutorOf(id).catch(() => null)) : false,
    ...(own || !id ? {} : { back: `/dashboard/parent?child=${id}&page=account` }),
  };
}

async function rowIdOf(clerkId: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("users")
    .select("id")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  return data?.id ?? null;
}

/** Asked as Pay is pressed: false when this checkout was closed (its plan was bought in another tab), hours were
 *  added for the student since the page was made, or paying now does something to a plan that the page did not say
 *  (`told`, its line): a Pro plan bought in another tab meanwhile was ended unsaid (2027-01-01). The page then loads
 *  again, and says so. Throws when Stripe or the database does not answer: nothing is charged on a guess. */
export async function stillPayable(
  userId: string,
  sessionId: string,
  purchases: number,
  told: string | null,
  /** The page's other checkout: the one-tap buttons have their own, beside the list of ways. */
  other: string | null = null
): Promise<boolean> {
  const found = await mine(userId, sessionId);
  if (!found || found.session.status !== "open") return false;
  const student = found.session.metadata?.userId ?? userId;
  if (student !== userId && !(await stillConnected(userId, student))) return false;
  const { ends } = await saidBefore(student, found.spec, await payerSays(student, userId));
  if (ends && ends !== told) return false;
  if (found.session.mode === "payment" && (await hoursJustAdded(student)).length > purchases)
    return false;
  if (other && !(await closeOther(userId, other))) return false;
  return found.session.mode !== "payment" || closeOthersHours(student, userId);
}

/** Closes the page's other checkout before this one is paid: a card here and a one-tap button on another device in the
 *  same second were two payments (2027-01-01). False when that one is already paid. Both pressed at once may close
 *  each other: then nothing is charged, and both pages load again. */
async function closeOther(userId: string, sessionId: string): Promise<boolean> {
  const status = async () => (await mine(userId, sessionId))?.session.status;
  if ((await status()) === "open")
    await stripe.checkout.sessions.expire(sessionId).catch(() => null);
  return (await status()) === "expired";
}

/** Whether the parent paying is still connected to the student. Throws when it cannot be read. */
async function stillConnected(parentClerkId: string, studentClerkId: string): Promise<boolean> {
  const id = await rowIdOf(parentClerkId);
  if (!id) return false;
  const linked = await connectedStudents(createAdminClient() as unknown as UntypedAdmin, id);
  return linked.some((s) => s.clerkId === studentClerkId);
}

/** The name the payer hears: null for the student, the student's for a parent. */
const payerSays = async (student: string, userId: string) =>
  student === userId ? null : ((await firstNameOf(student).catch(() => null)) ?? "Your student");

/** What paying does to the plans the student has, said before it. Throws when they cannot be read. */
async function saidBefore(student: string, spec: StripePriceSpec, name: string | null) {
  const pro = spec.planId === PRO_PLAN.id;
  // Pro beside a Cohort seat that has not opened yet ends the day the seat opens (deposit-line.ts)
  const besideSeat = pro ? await proBesideSeatLine(student, spec.term, name) : null;
  const ends =
    (await endsOnPaymentLine(student, spec.planId, name)) ??
    besideSeat ??
    (pro ? await givenProLine(student, name) : null);
  return { besideSeat, ends };
}

/** This account's own checkout for a student plan or a package, or null: a made-up id, somebody
 *  else's, or something else (the tutor plan, a cohort seat). A package a parent pays for a student
 *  is the parent's to pay (buyerId), not the student's. */
async function mine(userId: string, sessionId: string) {
  if (!SESSION_ID.test(sessionId)) return null;
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["subscription.latest_invoice", "customer", "payment_intent"],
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

/** What the plan's own bill took, in cents. */
const firstBill = (session: Stripe.Checkout.Session) => {
  const sub = session.subscription;
  const bill = sub && typeof sub !== "string" ? sub.latest_invoice : null;
  return bill && typeof bill !== "string" ? (bill.amount_paid ?? 0) : 0;
};

/** The free days a checkout was opened with (createPlanPaySession writes them), else 0. */
const trialOf = (session: Stripe.Checkout.Session) => {
  const days = Number(session.metadata?.trial ?? 0);
  return Number.isInteger(days) && days > 0 && days <= 30 ? days : 0;
};

/** A finished checkout as the page says it: a bank payment is accepted but not yet arrived. */
const stateOf = (session: Stripe.Checkout.Session, done?: Recorded) =>
  session.payment_status === "unpaid" || (done?.ok && done.clearing)
    ? ("clearing" as const)
    : ("paid" as const);

/** What recording a finished checkout came to: written (with the line naming any plan a package
 *  ended, and whether it was paid after the SAT day began), refused (no hours, and why), or not written. */
type Recorded =
  | { ok: true; ended: string | null; late?: true; trial?: TrialSaid; clearing?: true }
  | { ok: false; refused?: Refusal };

/** Writes the plan to the account from a finished checkout. The webhook writes the same row. The
 *  mobile number given on the page is kept on the Stripe customer, where the founder reads it (he
 *  calls a family who bought a package without a call). A paid package then ends the student's
 *  Pro plan (package-rules.ts); if Stripe refuses, the webhook tries again. */
async function record(session: Stripe.Checkout.Session, spec: StripePriceSpec): Promise<Recorded> {
  const customer = customerOf(session);
  const phone = session.customer_details?.phone;
  if (customer && phone && phone !== customer.phone)
    await stripe.customers.update(customer.id, { phone }).catch(() => null);
  if (session.mode === "payment") {
    // a bank payment is on its way: the webhook grants the package when it arrives
    if (session.payment_status === "unpaid") return { ok: true, ended: null };
    const userId = session.metadata?.userId ?? "";
    const planId = spec.planId;
    if (!isPackage(planId)) return { ok: false };
    let late = false;
    try {
      // granted only while its payment stands (given-back.ts); asked first, so a payment already
      // refunded is never said to be waiting for its refund
      if (await moneyWentBack(session.payment_intent))
        return { ok: false, refused: "payment-returned" };
      // never hours on a Cohort seat: the founder is told, to refund it
      if (await holdsCohort(userId)) {
        await alertCohortPackage(session).catch((e) => console.error("[plan-pay] alert", e));
        return { ok: false, refused: "cohort-refund" };
      }
      // paid after the sale ended (a race at midnight Central as the SAT day began, or a bank payment
      // landing then): kept and never refunded; the hours count toward the next SAT date once the
      // student sets it (founder, 2026-12-08), as access follows the saved date. Judged by when the
      // grant was first written, not when the page is opened: a receipt reopened days later says
      // what it said then. The page shows a plain receipt in place of the welcome.
      const { grant } = await recordPurchaseGrant({
        userId,
        planId,
        checkoutSessionId: session.id,
      });
      late = !paidInTime(await packageSaleEndsFor(userId), new Date(grant.startsAt));
    } catch (e) {
      console.error("[plan-pay] could not record the package", e);
      return { ok: false };
    }
    // the webhook retries a cancel that fails here
    const ended = await endReplacedPlans(userId, {
      id: session.id,
      created: session.created,
      planId,
      paymentIntent: session.payment_intent,
      customer: session.customer,
      buyerId: session.metadata?.buyerId ?? null,
    }).catch(() => [] as string[]);
    // said to the payer: a parent hears the student's name
    const buyer = session.metadata?.buyerId;
    const name = buyer && buyer !== userId ? await firstNameOf(userId).catch(() => null) : null;
    return {
      ok: true,
      ended: endedLine(ended, buyer && buyer !== userId ? (name ?? "Your student") : null, planId),
      ...(late ? { late: true as const } : {}),
    };
  }
  // the student has Pro already, paid in another tab or by another parent: this one ended, unpaid (the webhook
  // does the same when a read fails here)
  const begun = session.subscription;
  if (spec.planId === PRO_PLAN.id && begun && typeof begun !== "string") {
    const second = await endSecondTrial(session.metadata?.userId ?? "", begun).catch((e) => {
      console.error("[plan-pay] a second plan was not looked for", e);
      return false;
    });
    if (second) return { ok: false, refused: "second-pro" };
  }
  // a card has one free trial: one that had it before pays now, and the plan is written as it then stands
  const sub =
    session.subscription && typeof session.subscription !== "string"
      ? await oneTrialPerCard(session.subscription)
      : null;
  const parsed = sub ? subscriptionRow(sub) : null;
  // the same plan still open in another tab, or behind the other list of ways, cannot be paid again
  const payer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  const closing = payer ? closeOpenRenewals(payer, session.metadata?.userId ?? "") : null;
  if (!parsed) {
    await closing;
    return { ok: false };
  }
  const { error } = await createAdminClient()
    .from("subscriptions")
    .upsert(parsed.row, { onConflict: "stripe_subscription_id" });
  await closing;
  // the 12-month plan never renews; a refusal here never holds up the payment (the webhook does it too)
  if (sub)
    await endYearPlan(sub, parsed.row.billing_term).catch((e) =>
      console.error("[plan-pay] the 12-month plan was not set to end", e)
    );
  if (error) console.error("[plan-pay] could not record the plan", error.message);
  if (error) return { ok: false };
  const trial = sub ? trialOutcome(sub) : null;
  if (trial === "unpaid") return { ok: false, refused: "trial-unpaid" };
  return {
    ok: true,
    ended: null,
    ...(trial ? { trial: trial === "running" ? ("running" as const) : ("charged" as const) } : {}),
    ...(trial === "clearing" ? { clearing: true as const } : {}),
  };
}

/** A package paid for a Cohort seat (refused before payment, so only a race could do it): no hours,
 *  and the founder is told, to refund it. Throws until the alert is sent, so the webhook retries. */
export async function alertCohortPackage(session: Stripe.Checkout.Session): Promise<void> {
  await alertUntilSent(`cohort-package:${session.id}`, "cohort-package", {
    subject: "Private hours paid for a Cohort student: refund",
    lines: [
      "Cohort students cannot buy Private hours, so none were added.",
      `Refund checkout ${session.id} in Stripe.`,
    ],
  });
}

/** The first payment after free days that still run; nothing for a plan that ends with them. */
async function firstOf(session: Stripe.Checkout.Session, spec: StripePriceSpec) {
  const sub = session.subscription;
  if (!sub || typeof sub === "string" || sub.status !== "trialing" || !sub.trial_end) return {};
  if (sub.cancel_at_period_end || (sub.cancel_at && sub.cancel_at <= sub.trial_end)) return {};
  const [first, seat] = await Promise.all([
    nextPayment(sub.id, spec.amount),
    proBesideSeatLine(session.metadata?.userId ?? "", spec.term),
  ]);
  return { first: { first, at: sub.trial_end * 1000, seat: seat !== null } };
}

/** The moment a payment is made on the page: asks Stripe whether this checkout is finished, and if so
 *  the account holds the plan from now. */
export async function confirmPlanPaid(
  userId: string,
  sessionId: string
): Promise<
  | {
      state: "paid" | "clearing";
      phone: string;
      ended: string | null;
      late?: true;
      trial?: TrialSaid;
    }
  | { state: "refused"; said: Refusal }
  | false
> {
  try {
    const found = await mine(userId, sessionId);
    if (!found || found.session.status !== "complete") return false;
    const { session, spec } = found;
    const done = await record(session, spec);
    if (!done.ok) return done.refused ? { state: "refused", said: done.refused } : false;
    // the founder hears of a card sale now; a bank one when the money arrives (the webhook). Sent
    // once, whichever of this page and the webhook gets there first (billing/alerts.ts).
    await alertCheckoutSale(session);
    return {
      state: stateOf(session, done),
      phone: phoneOf(session),
      ended: done.ended,
      ...(done.trial ? { trial: done.trial } : {}),
      ...(done.late ? { late: true as const } : {}),
    };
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
      const done = await record(session, spec);
      if (!done.ok && done.refused) return { state: "refused", spec, said: done.refused };
      return {
        state: stateOf(session, done),
        spec,
        phone: phoneOf(session),
        trialDays: trialOf(session),
        // a card that had its free days paid on the plan's first bill, not at the checkout
        paid: session.amount_total || firstBill(session),
        hours: await packageFor(session, userId),
        ...(done.ok && done.trial ? { trial: done.trial } : {}),
        ...(done.ok && done.trial === "running" ? await firstOf(session, spec) : {}),
        ended: done.ok ? done.ended : null,
        late: done.ok && done.late === true,
      };
    }
    // a package the student may not have is not opened: a Cohort seat (founder, 2026-12-02), or a
    // package whose sale has ended (the SAT day has started in Central)
    let expiresAt: number | undefined;
    if (session.mode === "payment") {
      const student = session.metadata?.userId ?? "";
      const buyer = session.metadata?.buyerId;
      const byParent = !!buyer && buyer !== student;
      const back = byParent
        ? "/dashboard/parent?page=account"
        : "/dashboard/student?page=account&folder=plan";
      // a page left open while the parent disconnected (2027-01-01: it still took the whole payment)
      if (byParent && !(await stillConnected(buyer, student)))
        return { state: "closed", spec, said: "not-connected", back };
      if (await holdsCohort(student)) return { state: "closed", spec, said: "cohort-hours", back };
      // the sale ends at midnight Central as the SAT day starts, and a page is not opened inside
      // Stripe's shortest expiry before that (sale-window.ts)
      const now = new Date();
      const ends = await packageSaleEndsFor(student);
      const sale = pageExpiry(ends, now);
      // "has passed" only once it has: on the SAT day itself, and in the half hour before, the buyer
      // goes back with no line, to a plan screen that offers nothing then
      if (!sale.open)
        return {
          state: "closed",
          spec,
          said: saleDatePassed(ends, now) ? (byParent ? "sat-date-parent" : "sat-date") : null,
          back,
        };
      expiresAt = sale.expiresAt;
    }
    // a renewing plan paid with the page's other checkout (the one-tap buttons have their own):
    // nothing is left to pay. A second package is a real purchase (more hours), so it is not asked.
    if (session.mode === "subscription") {
      const { data: held } = await createAdminClient()
        .from("subscriptions")
        .select("plan_id, status, billing_term, stripe_customer_id")
        .eq("user_id", userId);
      const has = held?.filter((s) => s.plan_id === spec.planId && HELD.has(s.status)) ?? [];
      // a plan of another length, or on another payer's card, was not bought here: this checkout took nothing,
      // and a welcome read as if it had (2027-01-01)
      const here = customerOf(session)?.id;
      if (has.some((s) => s.billing_term === spec.term && s.stripe_customer_id === here))
        return { state: "paid", spec, phone: phoneOf(session) };
      if (has.length) return { state: "refused", spec, said: "second-pro" };
    }
    if (session.status !== "open" || !session.client_secret) return { state: "gone", spec };
    const customer = customerOf(session);
    // the one-tap buttons have a checkout of their own (see createPlanPaySession), the same one in
    // every tab this plan is open in (one-checkout.ts)
    const shared = customer
      ? await openCheckout({
          customerId: customer.id,
          userId: session.metadata?.userId ?? userId,
          spec,
          trialDays: trialOf(session),
          tap: true,
        })
      : null;
    const tap = shared?.client_secret
      ? shared
      : customer
        ? await createPlanPaySession({
            customerId: customer.id,
            spec,
            // the student the plan or hours are for, and the parent paying, as on the first checkout
            userId: session.metadata?.userId ?? userId,
            ...(session.metadata?.buyerId ? { buyerId: session.metadata.buyerId } : {}),
            // the buyer's Stripe receipt, as on the card checkout (start-checkout.ts)
            ...(customer.email ? { receiptEmail: customer.email } : {}),
            returnUrl: planPayReturnUrl(appUrl),
            tap: true,
            ...(trialOf(session) ? { trialDays: trialOf(session) } : {}),
            // ends with the card checkout's sale (sale-window.ts)
            ...(expiresAt ? { expiresAt } : {}),
          }).catch(() => null)
        : null;
    // said before paying, to the payer (a parent hears the student's name); a failed read says
    // nothing rather than stop the payment (the plan still ends once it is paid)
    const student = session.metadata?.userId ?? userId;
    const { besideSeat, ends } = await saidBefore(
      student,
      spec,
      await payerSays(student, userId)
    ).catch(() => ({ besideSeat: null, ends: null }));
    // never in the way of a sale: a failed read says nothing, and is asked again as Pay is pressed
    const added = session.mode === "payment" ? await hoursJustAdded(student).catch(() => []) : [];
    const hours = await packageFor(session, userId);
    return {
      state: "open",
      ...(hours
        ? { hours, added: justAddedLine(added, hours.student), purchases: added.length }
        : {}),
      clientSecret: session.client_secret,
      tapSecret: tap?.client_secret ?? "",
      tapId: tap?.client_secret ? tap.id : null,
      spec,
      email: customer?.email ?? "",
      phone: customer?.phone ?? "",
      ends,
      beforeSeat: besideSeat !== null,
      trialDays: trialOf(session),
    };
  } catch (e) {
    console.error("[plan-pay] could not open the payment", e);
    // a checkout Stripe does not know is nobody's; anything else is a hiccup
    return notAtStripe(e) ? null : { state: "trouble" };
  }
}
