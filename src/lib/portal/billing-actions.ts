"use server";

/*
 * Karman's own billing page (founder, 2026-12-05), in place of Stripe's hosted one: read the plan,
 * card and receipts; end the plan at the close of its paid time, with the reason why; keep it after
 * all; and change the card. The rules that need no server are billing-model.ts.
 *
 * Who may act: whoever pays for the plan, and nobody else (billing-payer.ts). A plan a parent pays
 * for is stored under the student's id, so the student reads its name and dates only, and the
 * paying parent reads and changes it from the parent portal, naming the child; another connected
 * parent changes nothing. An admin previewing reads what that account reads and changes nothing.
 * Only the student's own `subscriptions` row is ever touched, found by their Clerk id (the child is
 * checked against the parent's links), and only a Pro one (RENEWING_PLAN_ID): a plan bought once
 * (Cohort, Private) or given by a school or a tutor has no row and so no cancel, no card and
 * nothing to change here. Nothing here charges a card, except one thing
 * the student asks for by name: on a plan whose last payment failed, saving a new card pays that
 * open payment with it (the button says "Save and pay $X now"), once, with Stripe's idempotency key.
 *
 * Whose word wins: Stripe's. The page and both actions read the plan's end, period and status from
 * Stripe itself, because webhook events can arrive out of order and a plan set to end on Stripe's
 * own page may never have reached our table. Our table is the fallback only when Stripe can't be
 * reached (reading), and is brought up to date after each change. Once Stripe has made a change, a
 * failed save to our table is logged and never reported as a failed change.
 *
 * Twice in a row: cancelling a plan already set to end, or keeping one that renews, changes nothing
 * and says the same; the page also waits for each answer before another tap counts.
 *
 * Changing the card: the card is typed into Stripe's own frame (a SetupIntent and the Payment
 * Element), so card numbers never touch this site; the server then checks the SetupIntent with
 * Stripe and makes that card the plan's and the customer's default.
 *
 * Development seeds carry placeholder ids ("sub_dev...", "cus_dev..."): those are changed in the
 * database only, never sent to Stripe, and refused in production.
 */
import { nextCents } from "@/lib/billing/next-payment";
import { PRO_TERMS } from "@/lib/marketing/offer";
import { ENDS_WITH_COHORT } from "@/lib/checkout/renewing";
import { seatEndsYear, syncProWithCohort } from "@/lib/checkout/pro-until-cohort";
import { getPlan } from "@/lib/plans";
import { proUntilCohortLine } from "@/lib/plans/opening-words";
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { portalDb, type Failure } from "./own-student";
import { billingFor, notPayer, pays } from "./billing-payer";
import { cardForTermChange, dropTermChange, nextTermOf } from "./next-term";
import {
  LIVE,
  endUnpaidYear,
  isDev,
  iso,
  endsWithCohort,
  liveSub,
  planRow,
  stateOf,
  whyCanceled,
  type Row,
} from "./billing-stripe";
import {
  billingView,
  cancelInputSchema,
  cardSavedSchema,
  childSchema,
  endsAt,
  yearPlanRunning,
  yearPlanUnpaid,
  type BillingCard,
  type BillingReceipt,
  type BillingView,
} from "./billing-model";

function cardOf(pm: string | Stripe.PaymentMethod | null | undefined): BillingCard | null {
  if (!pm || typeof pm === "string" || !pm.card) return null;
  return {
    brand: pm.card.brand,
    last4: pm.card.last4,
    expMonth: pm.card.exp_month,
    expYear: pm.card.exp_year,
  };
}

/** The open payment of a plan whose last payment failed: Stripe's invoice id and what is owed. */
function openPayment(sub: Stripe.Subscription): { id: string; cents: number } | null {
  if (sub.status !== "past_due") return null;
  const inv = sub.latest_invoice;
  if (!inv || typeof inv === "string" || inv.status !== "open" || !inv.id) return null;
  return inv.amount_remaining > 0 ? { id: inv.id, cents: inv.amount_remaining } : null;
}

/** The card the plan is charged to: the subscription's own way to pay, else the customer's
 *  default. A plan paid from a bank account has no card, even when the customer keeps one. */
async function cardOnFile(row: Row, sub: Stripe.Subscription): Promise<BillingCard | null> {
  if (sub.default_payment_method) return cardOf(sub.default_payment_method);
  const customer = await stripe.customers.retrieve(row.stripe_customer_id, {
    expand: ["invoice_settings.default_payment_method"],
  });
  if (customer.deleted) return null;
  return cardOf(customer.invoice_settings?.default_payment_method);
}

/** The plan's paid invoices, newest first, with Stripe's receipt page for each. Only this plan's:
 *  a parent paying for two children is one customer, and each child's page lists its own. */
async function receiptsOf(row: Row): Promise<BillingReceipt[]> {
  const list = await stripe.invoices.list({
    subscription: row.stripe_subscription_id,
    status: "paid",
    limit: 12,
  });
  return list.data
    .filter((inv) => inv.amount_paid > 0)
    .map((inv) => ({
      id: inv.id ?? "",
      at: iso(inv.status_transitions?.paid_at ?? inv.created) ?? "",
      cents: inv.amount_paid,
      url: inv.hosted_invoice_url ?? inv.invoice_pdf ?? null,
    }));
}

/** Saves what Stripe now says about the plan's end, without waiting for the webhook. Stripe has
 *  already made the change, so a failed save is logged (the webhook brings the row up to date)
 *  and never reported to the student as a failed change. */
async function saveCancelState(row: Row, sub: Stripe.Subscription) {
  const { error } = await portalDb()
    .from("subscriptions")
    .update({
      cancel_at_period_end: sub.cancel_at_period_end ?? false,
      cancel_at: iso(sub.cancel_at),
      current_period_end: iso(sub.items?.data?.[0]?.current_period_end) ?? row.current_period_end,
    })
    .eq("stripe_subscription_id", row.stripe_subscription_id)
    .eq("user_id", row.user_id);
  if (error) console.error("[billing] plan end not saved after Stripe's change:", error.message);
}

// ---------------------------------------------------------------- read

const GIVEN_BY: Record<string, "school" | "tutor" | "other"> = {
  school: "school",
  "tutor-affiliate": "tutor",
  admin: "other",
};

/** Pro the student holds besides the plan paid for here, the one that lasts longest. Unreadable reads as none. */
async function staysOf(row: Row): Promise<BillingView["stays"]> {
  const plan = await getPlan(row.user_id, undefined, undefined, {}).catch(() => null);
  const end = Date.parse(row.cancel_at ?? row.current_period_end ?? "") || Date.now();
  const last = (s: { endsAt: string | null }) => (s.endsAt ? Date.parse(s.endsAt) : Infinity);
  const [given] = (plan?.sources ?? [])
    .filter((s) => GIVEN_BY[s.kind] && s.planId !== "free" && last(s) > end)
    .sort((a, b) => last(b) - last(a));
  return given && { from: GIVEN_BY[given.kind], until: given.endsAt };
}

/** The plan as it stands, with the day a waiting Cohort seat ends a 12-month one. */
async function standing(row: Row, sub: Stripe.Subscription | null) {
  const now = sub ? stateOf(row, sub) : row;
  if (!sub || now.cohort_ends_at || !yearPlanRunning(now)) return now;
  const at = await seatEndsYear(row.user_id, sub.created * 1000).catch(() => null);
  return at ? { ...now, cohort_ends_at: at } : now;
}

/** The day a waiting Cohort seat would end a canceled plan that is kept again. Unreadable reads as none. */
async function keptUntil(now: Row, sub: Stripe.Subscription): Promise<string | null> {
  const ends = endsAt(now);
  if (!ends) return null;
  const at =
    now.billing_term === "year"
      ? await seatEndsYear(now.user_id, sub.created * 1000).catch(() => null)
      : (await getPlan(now.user_id, undefined, undefined, {}).catch(() => null))?.cohortOpens?.at;
  return at && Date.parse(at) > Date.parse(ends) ? at : null;
}

/** The plan, its price, the next payment or the last day, the card and the receipts. Null when the
 *  student has no renewing plan (Free, a school's, a one-time purchase). */
export async function actionBillingDetails(
  input: unknown
): Promise<{ ok: true; view: BillingView | null } | Failure> {
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Try that again." };
  try {
    const who = await billingFor(parsed.data.child, false);
    if (!who.ok) return who;
    const row = await planRow(who.student.clerkId);
    if (!row) return { ok: true, view: null };
    const stays = await staysOf(row);
    // someone else pays: the plan and its dates, never their card, receipts or amounts
    if (!(await pays(row, who.viewer))) {
      const sub = isDev(row.stripe_subscription_id) ? null : await liveSub(row).catch(() => null);
      const now = await standing(row, sub);
      return {
        ok: true,
        view: billingView(now, { card: null, receipts: [], payer: false, stays }),
      };
    }
    if (isDev(row.stripe_subscription_id) || isDev(row.stripe_customer_id))
      return { ok: true, view: billingView(row, { card: null, receipts: [], stays }) };
    // Stripe not answering leaves the plan readable from our table: the page says the rest didn't load
    let trouble = false;
    const failed = (what: string) => (e: unknown) => {
      console.error(`[billing] ${what} read failed:`, e instanceof Error ? e.message : e);
      trouble = true;
      return null;
    };
    const [sub, receipts] = await Promise.all([
      liveSub(row).catch(failed("plan")),
      receiptsOf(row).catch(failed("receipts")),
    ]);
    const next = sub ? nextTermOf(sub, row.billing_term) : null;
    const card = sub ? await cardOnFile(row, sub).catch(failed("card")) : null;
    const now = await standing(row, sub);
    // three rounds of testers read "covers only the days left" and no sum
    const kept = sub && (await keptUntil(now, sub));
    // the 12 months are paid once: only in their free days is that payment still ahead
    const ahead = now.billing_term !== "year" || now.status === "trialing";
    const cents =
      sub && ahead && now.cohort_ends_at && !endsAt(now)
        ? await nextCents(sub.id)
        : sub && ahead && kept
          ? await nextCents(sub.id, kept)
          : null;
    // 12 months bought beside a waiting seat run on past it; a shorter length would not
    const seat =
      now.billing_term === "year" && now.status === "trialing" && !now.cohort_ends_at
        ? (await getPlan(now.user_id, undefined, undefined, {}).catch(() => null))?.cohortOpens
        : null;
    const full = PRO_TERMS.find((t) => t.term === now.billing_term)?.price;
    return {
      ok: true,
      view: billingView(now, {
        keptUntil: kept,
        shorterEnds:
          seat && proUntilCohortLine(seat, who.viewer.parent ? "Your student" : null, false),
        nextCents: cents,
        nextIsLast: !!cents && !!full && cents < full * 100,
        card,
        receipts: receipts ?? [],
        trouble,
        due: sub ? openPayment(sub) : null,
        nextTerm: next,
        stays,
      }),
    };
  } catch (e) {
    console.error("[billing] read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Your billing didn't load. Try again in a moment." };
  }
}

// ---------------------------------------------------------------- cancel and keep

/** The plan to change and who asks, once the server has checked they pay for it. */
async function payersPlan(
  child: string | undefined
): Promise<{ ok: true; row: Row | null } | Failure> {
  const who = await billingFor(child, true);
  if (!who.ok) return who;
  const row = await planRow(who.student.clerkId);
  if (row && !(await pays(row, who.viewer))) return notPayer(who.viewer);
  return { ok: true, row };
}

/** Ends the plan at the close of its paid time and keeps the reason. Nothing is charged again; the
 *  plan stays open until `endsOn`, and can be kept until then. A 12-month plan whose one payment failed
 *  has no paid time: it ends at once (`ended`), and so does the payment. */
export async function actionCancelPlan(
  input: unknown
): Promise<{ ok: true; endsOn: string | null; ended?: boolean } | Failure> {
  const parsed = cancelInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick a reason first." };
  try {
    const plan = await payersPlan(parsed.data.child);
    if (!plan.ok) return plan;
    const saved = plan.row;
    // Stripe's word on whether the plan already ends, not our table's (it can lag)
    const live =
      saved && !isDev(saved.stripe_subscription_id)
        ? await stripe.subscriptions.retrieve(saved.stripe_subscription_id)
        : null;
    const row = saved && live ? stateOf(saved, live) : saved;
    if (!row || !LIVE.has(row.status))
      return { ok: false, error: "There's no plan to cancel on this account." };
    const unpaid = yearPlanUnpaid(row);
    if (!unpaid && endsAt(row)) return { ok: true, endsOn: endsAt(row) };
    let ends: string | null;
    if (isDev(row.stripe_subscription_id) && process.env.NODE_ENV === "production")
      return { ok: false, error: "That plan can't be changed here." };
    if (unpaid) {
      ends = await endUnpaidYear(row, parsed.data.reason, parsed.data.note);
    } else if (isDev(row.stripe_subscription_id)) {
      const dev = { ...row, cancel_at_period_end: true };
      const { error } = await portalDb()
        .from("subscriptions")
        .update({ cancel_at_period_end: true })
        .eq("stripe_subscription_id", row.stripe_subscription_id)
        .eq("user_id", row.user_id);
      if (error) throw error;
      ends = endsAt(dev);
    } else {
      // a change of length that is waiting goes first: Stripe ends no plan with one on it
      if (live) await dropTermChange(live);
      // one set to end with a Cohort seat has a later end already: that end moves up to its paid time
      const paidTo = live?.items?.data?.[0]?.current_period_end;
      const sub = await stripe.subscriptions.update(row.stripe_subscription_id, {
        ...(live && endsWithCohort(live) && paidTo
          ? {
              cancel_at: paidTo,
              proration_behavior: "none" as const,
              metadata: { [ENDS_WITH_COHORT]: "" },
            }
          : { cancel_at_period_end: true }),
        cancellation_details: whyCanceled(parsed.data.reason, parsed.data.note),
      });
      await saveCancelState(row, sub);
      ends =
        iso(sub.cancel_at) ??
        iso(sub.items?.data?.[0]?.current_period_end) ??
        row.current_period_end;
    }
    const { error: reasonError } = await portalDb()
      .from("plan_cancellations")
      .insert({
        user_id: row.user_id,
        stripe_subscription_id: row.stripe_subscription_id,
        plan_id: row.plan_id,
        reason: parsed.data.reason,
        note: parsed.data.note ?? null,
        ends_at: ends,
      });
    // the plan is already set to end: a lost reason is logged, never shown as a failed cancel
    if (reasonError) console.error("[billing] cancel reason not saved:", reasonError.message);
    return { ok: true, endsOn: ends, ...(unpaid ? { ended: true } : {}) };
  } catch (e) {
    console.error("[billing] cancel failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't go through, and your plan hasn't changed. Try again." };
  }
}

/** Keeps a plan that was set to end: it renews again as before. */
export async function actionKeepPlan(
  input: unknown
): Promise<{ ok: true; renewsOn: string | null } | Failure> {
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Try that again." };
  try {
    const plan = await payersPlan(parsed.data.child);
    if (!plan.ok) return plan;
    const saved = plan.row;
    // Stripe's word on whether and how the plan is set to end, not our table's (it can lag)
    const live =
      saved && !isDev(saved.stripe_subscription_id)
        ? await stripe.subscriptions.retrieve(saved.stripe_subscription_id)
        : null;
    const row = saved && live ? stateOf(saved, live) : saved;
    if (!row || !LIVE.has(row.status))
      return { ok: false, error: "This plan has already ended. Pick a plan to start again." };
    // the 12-month plan's end is its last paid day, not a cancel: clearing it would charge a second year
    if (yearPlanRunning(row))
      return { ok: false, error: "This plan is one payment for 12 months, so it doesn't renew." };
    if (!endsAt(row)) return { ok: true, renewsOn: row.current_period_end };
    // the Cohort seat opens that day (checkout/pro-until-cohort.ts)
    if (live && endsWithCohort(live))
      return {
        ok: false,
        error:
          "This plan ends the day your Cohort opens, because the Cohort includes everything in it.",
      };
    let renews = row.current_period_end;
    if (isDev(row.stripe_subscription_id) || !live) {
      if (process.env.NODE_ENV === "production")
        return { ok: false, error: "That plan can't be changed here." };
      const { error } = await portalDb()
        .from("subscriptions")
        .update({ cancel_at_period_end: false, cancel_at: null })
        .eq("stripe_subscription_id", row.stripe_subscription_id)
        .eq("user_id", row.user_id);
      if (error) throw error;
    } else {
      // Stripe clears a set end time with an empty value, and the period-end flag with false
      const sub = await stripe.subscriptions.update(row.stripe_subscription_id, {
        ...(row.cancel_at && !row.cancel_at_period_end
          ? { cancel_at: "" }
          : { cancel_at_period_end: false }),
      });
      await saveCancelState(row, sub);
      // a plan kept while a Cohort seat waits still ends the day the seat opens. Only the next visit to the student's
      // portal set that again, and until then the payer read that the plan goes on (2027-01-01)
      await syncProWithCohort(row.user_id);
      renews = iso(sub.items?.data?.[0]?.current_period_end) ?? renews;
    }
    const { data: open } = await portalDb()
      .from("plan_cancellations")
      .select("id")
      .eq("user_id", row.user_id)
      .eq("stripe_subscription_id", row.stripe_subscription_id)
      .is("kept_at", null)
      .order("created_at", { ascending: false })
      .limit(1);
    const last = (open as { id: string }[] | null)?.[0];
    if (last)
      await portalDb()
        .from("plan_cancellations")
        .update({ kept_at: new Date().toISOString() })
        .eq("id", last.id);
    return { ok: true, renewsOn: renews };
  } catch (e) {
    console.error("[billing] keep failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't go through. Try again in a moment." };
  }
}

// ---------------------------------------------------------------- the card

/** Opens Stripe's card frame for this student's plan: the page gets a set-up to confirm in the
 *  frame, and Stripe's public key. */
export async function actionCardSetup(
  input: unknown
): Promise<{ ok: true; clientSecret: string; publishableKey: string } | Failure> {
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Try that again." };
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
  try {
    const plan = await payersPlan(parsed.data.child);
    if (!plan.ok) return plan;
    const row = plan.row;
    // Stripe's status decides, not our table (a row wrongly marked ended must not stop a card)
    if (
      !row ||
      isDev(row.stripe_customer_id) ||
      isDev(row.stripe_subscription_id) ||
      !publishableKey ||
      !LIVE.has((await liveSub(row)).status)
    )
      return { ok: false, error: "There's no card to change on this account." };
    const intent = await stripe.setupIntents.create({
      customer: row.stripe_customer_id,
      usage: "off_session",
      // cards only, and the wallets that pay by card (Apple Pay, Google Pay): never BLIK, Pix or
      // the other ways Stripe's settings may switch on (billing test, 2026-12-17)
      payment_method_types: ["card"],
      metadata: { userId: row.user_id, subscription: row.stripe_subscription_id },
    });
    if (!intent.client_secret) throw new Error("No client secret");
    return { ok: true, clientSecret: intent.client_secret, publishableKey };
  } catch (e) {
    console.error("[billing] card setup failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "The card form didn't open. Try again in a moment." };
  }
}

/** What happened to an open payment when the card was saved: none was paid (none was open, or
 *  the page did not show the one Stripe has now), it is paid, the bank declined it, the bank
 *  wants the student to approve it on Stripe's payment page, or it is unknown (the payment failed to
 *  answer and Stripe could not be asked after). The card is saved in every case. */
export type DuePaid = "none" | "paid" | "declined" | "confirm" | "unknown";

/** An open payment, as the page shows it and sends it back. */
export interface Owed {
  invoiceId: string;
  cents: number;
}

export type CardSaved = {
  ok: true;
  card: BillingCard | null;
  due: DuePaid;
  /** What was paid, when `due` is "paid". */
  paidCents: number | null;
  /** What Stripe says is still owed now, after all of this; null when nothing is. */
  owed: Owed | null;
  /** Stripe's payment page, where the student approves a payment their bank wants to check. */
  approveUrl: string | null;
};

/** The subscription's open invoices, oldest first: what is still owed after a payment. */
async function stillOwed(subscriptionId: string): Promise<Owed | null> {
  const open = await stripe.invoices.list({
    subscription: subscriptionId,
    status: "open",
    limit: 10,
  });
  const left = open.data
    .filter((inv) => inv.id && inv.amount_remaining > 0)
    .sort((x, y) => x.created - y.created);
  return left[0] ? { invoiceId: left[0].id ?? "", cents: left[0].amount_remaining } : null;
}

/** A payment the bank wants the cardholder to approve (3D Secure), rather than a decline. */
function needsApproval(e: unknown): boolean {
  const err = e as { code?: string; raw?: { payment_intent?: { status?: string } } };
  return (
    err?.code === "authentication_required" ||
    err?.code === "invoice_payment_intent_requires_action" ||
    err?.raw?.payment_intent?.status === "requires_action"
  );
}

/** After Stripe's frame says the card is saved: checks it with Stripe, then charges the plan to it
 *  from the next payment on. On a plan whose last payment failed, pays that open payment with the
 *  new card, but only when the page showed it ("Save and pay $X now") and sent back the same
 *  invoice and amount Stripe has open now; once only (Stripe's idempotency key, and only an open
 *  invoice). Stripe's status decides, never our table. Otherwise the card is only saved and the
 *  page is told what is owed now. */
export async function actionCardSaved(input: unknown): Promise<CardSaved | Failure> {
  const parsed = cardSavedSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That card wasn't saved. Try again." };
  try {
    const plan = await payersPlan(parsed.data.child);
    if (!plan.ok) return plan;
    const row = plan.row;
    if (!row || isDev(row.stripe_subscription_id))
      return { ok: false, error: "There's no plan on this account." };
    // Stripe's status decides, not our table (a row wrongly marked ended must not refuse the card)
    const sub = await liveSub(row);
    if (!LIVE.has(sub.status)) return { ok: false, error: "There's no plan on this account." };
    const intent = await stripe.setupIntents.retrieve(parsed.data.setupIntentId, {
      expand: ["payment_method"],
    });
    const customer = typeof intent.customer === "string" ? intent.customer : intent.customer?.id;
    const pm = typeof intent.payment_method === "string" ? null : intent.payment_method;
    if (
      intent.status !== "succeeded" ||
      customer !== row.stripe_customer_id ||
      intent.metadata?.userId !== row.user_id ||
      intent.metadata?.subscription !== row.stripe_subscription_id ||
      !pm
    )
      return { ok: false, error: "That card wasn't saved. Try again." };
    await stripe.subscriptions.update(row.stripe_subscription_id, {
      default_payment_method: pm.id,
    });
    await cardForTermChange(sub, pm.id).catch((e: unknown) =>
      console.error("[billing] the change of length kept its old card:", e)
    );
    // the plan already charges the new card; the customer's default only matters for later plans
    try {
      await stripe.customers.update(row.stripe_customer_id, {
        invoice_settings: { default_payment_method: pm.id },
      });
    } catch (e) {
      console.error("[billing] customer default card not set:", e instanceof Error ? e.message : e);
    }
    const card = cardOf(pm);
    const saved = { ok: true as const, card, paidCents: null, approveUrl: null };
    const owed = openPayment(sub);
    const asked = parsed.data.pay;
    const now = owed && { invoiceId: owed.id, cents: owed.cents };
    // pay only what the page showed, and only while Stripe still has exactly that open
    if (!owed || !asked || asked.invoiceId !== owed.id || asked.cents !== owed.cents)
      return { ...saved, due: "none", owed: now };
    try {
      await stripe.invoices.pay(
        owed.id,
        { payment_method: pm.id },
        { idempotencyKey: `karman-pay-${owed.id}-${pm.id}` }
      );
    } catch (e) {
      console.error("[billing] open payment not taken:", e instanceof Error ? e.message : e);
      // a timeout can hide a payment that went through: Stripe's invoice says what is true
      const inv = await stripe.invoices.retrieve(owed.id).catch(() => null);
      // Stripe could not be asked: nobody knows yet whether it went through, so it is not "declined"
      if (!inv) return { ...saved, due: "unknown", owed: now };
      if (inv.status !== "paid") {
        if (needsApproval(e))
          return {
            ...saved,
            due: "confirm",
            owed: now,
            approveUrl: inv?.hosted_invoice_url ?? null,
          };
        return { ...saved, due: "declined", owed: now };
      }
    }
    const left = await stillOwed(row.stripe_subscription_id).catch(() => null);
    return { ...saved, due: "paid", paidCents: owed.cents, owed: left };
  } catch (e) {
    console.error("[billing] card save failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That card wasn't saved. Try again in a moment." };
  }
}
