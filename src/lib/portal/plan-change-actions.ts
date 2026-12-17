"use server";

/*
 * Changing a renewing plan on Karman's own billing page, not Stripe's (billing test, 2026-12-17).
 * The rules and words that need no server are plan-change-model.ts.
 *
 * Who may act: the signed-in student whose plan it is (ownStudent); an admin previewing can read
 * where the plan stands but change nothing. Only the student's own `subscriptions` row is used,
 * found by their Clerk id, never by an id sent from the page.
 *
 * Practice to Pro, today:
 *   1. The quote: Stripe's own preview of the invoice the swap makes now (proration "always
 *      invoice" at one fixed moment), so the page shows exactly what Stripe will charge.
 *   2. The upgrade: the page sends back that moment and the amount it showed. Stripe is asked
 *      again for the same moment; a different amount is not charged, the new one is shown. Then
 *      Stripe swaps the price with payment_behavior "pending_if_incomplete": the swap applies only
 *      once the payment is paid, so Pro never opens on an unpaid payment. Our row says Pro only
 *      after Stripe does.
 *   3. A declined payment: its invoice is voided, which drops the pending swap; nothing is charged
 *      and the plan stays Practice. A payment the bank wants approved stays open on Stripe's page
 *      (its pending swap lasts about a day); once approved Stripe applies the swap and the webhook
 *      records Pro.
 *   Twice: Stripe's idempotency key is the plan and its latest invoice, so a double press or a
 *   second tab with the same quote gets the first answer, and a second tab with another quote is
 *   refused by Stripe and then told where the plan stands. A plan set to end, or owing a payment,
 *   is not changed: the page says to keep it, or pay, first.
 *
 * Pro to Practice, from the next payment: a subscription schedule keeps Pro to the end of the
 * paid time, then bills Practice. Nothing is charged or refunded now. Undo lets the schedule go,
 * and Pro renews as before.
 */
import type Stripe from "stripe";
import { getCheckoutPrice, stripe } from "@/lib/integrations/stripe/client";
import { findStripePrice, type BillingTerm } from "@/lib/integrations/stripe/prices";
import { ownStudent, portalDb, viewedStudent, type Failure } from "./own-student";
import { emptySchema } from "./settings-schemas";
import { LIVE, dropSchedule, isDev, iso, planRow, type Row } from "./billing-stripe";
import {
  blockedBy,
  quoteFresh,
  upgradeInputSchema,
  type ChangeState,
  type UpgradeAnswer,
  type UpgradeQuote,
} from "./plan-change-model";
import type { RenewingPlanId } from "./billing-model";

const NO_PLAN = "There's no plan to change on this account.";
const FAILED = "That didn't go through, and your plan hasn't changed. Try again.";
const now = () => Math.floor(Date.now() / 1000);

interface Plan {
  row: Row;
  sub: Stripe.Subscription;
  item: Stripe.SubscriptionItem;
  planId: RenewingPlanId;
  term: BillingTerm;
}

/** The student's renewing plan as Stripe has it now: its plan and term from the price it bills
 *  (as the webhook reads them), else from our row. Null with no live plan Stripe knows. */
async function current(clerkId: string): Promise<Plan | null> {
  const row = await planRow(clerkId);
  if (!row || isDev(row.stripe_subscription_id) || isDev(row.stripe_customer_id)) return null;
  const sub = await stripe.subscriptions.retrieve(row.stripe_subscription_id, {
    expand: ["latest_invoice", "schedule"],
  });
  const item = sub.items?.data?.[0];
  if (!item || !LIVE.has(sub.status)) return null;
  const meta = item.price?.metadata ?? {};
  const planId = (meta.plan_id ?? row.plan_id) as RenewingPlanId;
  const term = (meta.term ?? row.billing_term) as BillingTerm;
  if ((planId !== "practice" && planId !== "pro") || (term !== "month" && term !== "quarter"))
    return null;
  return { row, sub, item, planId, term };
}

/** Stripe's price for a plan and term, checked against offer.ts. */
async function priceOf(planId: RenewingPlanId, term: BillingTerm): Promise<Stripe.Price> {
  const spec = findStripePrice(planId, term);
  if (!spec) throw new Error(`no ${planId} price for ${term}`);
  return getCheckoutPrice(spec);
}

const invoiceOf = (sub: Stripe.Subscription) =>
  sub.latest_invoice && typeof sub.latest_invoice !== "string" ? sub.latest_invoice : null;

/** What Stripe will charge today to swap the plan to Pro at moment `at`. */
async function quote(plan: Plan, pro: Stripe.Price, at: number): Promise<UpgradeQuote> {
  const preview = await stripe.invoices.createPreview({
    customer: plan.row.stripe_customer_id,
    subscription: plan.sub.id,
    subscription_details: {
      items: [{ id: plan.item.id, price: pro.id }],
      proration_behavior: "always_invoice",
      proration_date: at,
    },
  });
  return {
    todayCents: preview.amount_due,
    priceCents: pro.unit_amount ?? 0,
    term: plan.term,
    nextOn: iso(plan.item.current_period_end) ?? plan.row.current_period_end ?? "",
    at,
  };
}

/** A switch to Practice set on the plan's schedule: the day it starts, else null. */
async function switchOn(plan: Plan): Promise<string | null> {
  const schedule = plan.sub.schedule;
  if (!schedule || typeof schedule === "string" || plan.planId !== "pro") return null;
  const practice = await priceOf("practice", plan.term);
  const next = schedule.phases.find(
    (p) =>
      p.start_date > now() &&
      p.items.some((i) => (typeof i.price === "string" ? i.price : i.price.id) === practice.id)
  );
  return next ? iso(next.start_date) : null;
}

/** The pending upgrade's payment, when there is one: the bank wants it approved ("confirm"), or
 *  it failed ("declined"). Read from Stripe's payment, never guessed. */
async function pendingPayment(
  sub: Stripe.Subscription
): Promise<{ state: "confirm" | "declined"; invoice: Stripe.Invoice } | null> {
  const invoice = invoiceOf(sub);
  if (!sub.pending_update || !invoice?.id || invoice.status !== "open") return null;
  const payments = await stripe.invoicePayments.list({
    invoice: invoice.id,
    expand: ["data.payment.payment_intent"],
  });
  const intent = payments.data
    .map((p) => p.payment?.payment_intent)
    .find((pi): pi is Stripe.PaymentIntent => !!pi && typeof pi !== "string");
  return {
    state: intent?.status === "requires_action" ? "confirm" : "declined",
    invoice,
  };
}

/** Pro is on in Stripe: our row and the plan's own notes say so too, without waiting for the
 *  webhook. Stripe has already made the change, so a failed save is logged, never reported. */
async function recordPro(plan: Plan, sub: Stripe.Subscription) {
  await stripe.subscriptions
    .update(sub.id, { metadata: { planId: "pro", term: plan.term } })
    .catch((e) => console.error("[plan-change] notes not updated:", e?.message ?? e));
  const { error } = await portalDb()
    .from("subscriptions")
    .update({
      plan_id: "pro",
      billing_term: plan.term,
      status: sub.status,
      current_period_end: iso(sub.items?.data?.[0]?.current_period_end),
    })
    .eq("stripe_subscription_id", sub.id)
    .eq("user_id", plan.row.user_id);
  if (error) console.error("[plan-change] Pro not saved after Stripe's change:", error.message);
}

/** Whether Stripe bills Pro now, with nothing pending. */
const onPro = (sub: Stripe.Subscription, pro: Stripe.Price) =>
  !sub.pending_update && sub.items?.data?.[0]?.price?.id === pro.id;

// ---------------------------------------------------------------- read

/** Where the plan stands for changing it: what may change, a switch set for later, an upgrade
 *  waiting for the bank. Null with no renewing plan Stripe knows. */
export async function actionChangeState(
  input: unknown
): Promise<{ ok: true; state: ChangeState | null } | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    const plan = await current(who.student.clerkId);
    if (!plan) return { ok: true, state: null };
    const pending = await pendingPayment(plan.sub);
    return {
      ok: true,
      state: {
        planId: plan.planId,
        term: plan.term,
        blocked: blockedBy(plan.sub),
        switchOn: await switchOn(plan),
        approveUrl:
          pending?.state === "confirm" ? (pending.invoice.hosted_invoice_url ?? null) : null,
      },
    };
  } catch (e) {
    console.error("[plan-change] read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Your plan's options didn't load. Try again in a moment." };
  }
}

// ---------------------------------------------------------------- Practice to Pro

/** What Stripe would charge today to move this Practice plan to Pro, and Pro's price after. */
export async function actionUpgradeQuote(
  input: unknown
): Promise<{ ok: true; quote: UpgradeQuote } | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const plan = await current(who.student.clerkId);
    if (!plan) return { ok: false, error: NO_PLAN };
    if (plan.planId === "pro") return { ok: false, error: "You're already on Pro." };
    const blocked = blockedBy(plan.sub);
    if (blocked === "ending")
      return { ok: false, error: "Your plan is set to end. Keep it first, then upgrade." };
    if (blocked === "owing")
      return {
        ok: false,
        error: "Your last payment didn't go through. Pay it first, then upgrade.",
      };
    if (plan.sub.pending_update)
      return { ok: false, error: "An upgrade is already waiting for your bank's approval." };
    const pro = await priceOf("pro", plan.term);
    return { ok: true, quote: await quote(plan, pro, now()) };
  } catch (e) {
    console.error("[plan-change] quote failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "The price didn't load. Try again in a moment." };
  }
}

/** Moves the Practice plan to Pro and takes today's payment, exactly the one the page showed. Pro
 *  opens only once Stripe says it is paid. */
export async function actionUpgrade(input: unknown): Promise<UpgradeAnswer | Failure> {
  const parsed = upgradeInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Try that again." };
  const who = await ownStudent();
  if (!who.ok) return who;
  const answer = (
    result: UpgradeAnswer["result"],
    more: Partial<Omit<UpgradeAnswer, "ok" | "result">> = {}
  ): UpgradeAnswer => ({ ok: true, result, approveUrl: null, quote: null, ...more });
  try {
    const plan = await current(who.student.clerkId);
    if (!plan) return { ok: false, error: NO_PLAN };
    const pro = await priceOf("pro", plan.term);
    // already done (a second tab, a press after the first answer): Stripe's word
    if (onPro(plan.sub, pro)) return answer("paid");
    const waiting = await pendingPayment(plan.sub);
    if (waiting?.state === "confirm")
      return answer("confirm", { approveUrl: waiting.invoice.hosted_invoice_url ?? null });
    if (plan.planId !== "practice") return { ok: false, error: NO_PLAN };
    if (blockedBy(plan.sub)) return { ok: false, error: FAILED };
    const { at, todayCents } = parsed.data;
    // the price shown, at the moment shown, only while it is fresh; otherwise the new one is shown
    const fresh = quoteFresh(at, now()) ? await quote(plan, pro, at) : null;
    if (!fresh || fresh.todayCents !== todayCents)
      return answer("changed", { quote: fresh ?? (await quote(plan, pro, now())) });
    const key = `karman-upgrade-${plan.sub.id}-${invoiceOf(plan.sub)?.id ?? "first"}`;
    try {
      // a switch to Practice set earlier goes first: the plan becomes Pro now instead
      await dropSchedule(plan.sub);
      await stripe.subscriptions.update(
        plan.sub.id,
        {
          items: [{ id: plan.item.id, price: pro.id }],
          proration_behavior: "always_invoice",
          proration_date: at,
          payment_behavior: "pending_if_incomplete",
        },
        { idempotencyKey: key }
      );
    } catch (e) {
      // a decline, a second tab's other quote, a timeout: Stripe's plan says what is true now
      console.error("[plan-change] upgrade answer:", e instanceof Error ? e.message : e);
    }
    const after = await stripe.subscriptions
      .retrieve(plan.sub.id, { expand: ["latest_invoice"] })
      .catch(() => null);
    if (!after) return answer("unknown");
    if (onPro(after, pro)) {
      await recordPro(plan, after);
      return answer("paid");
    }
    const pending = await pendingPayment(after);
    if (pending?.state === "confirm")
      return answer("confirm", { approveUrl: pending.invoice.hosted_invoice_url ?? null });
    if (pending?.state === "declined" && pending.invoice.id) {
      // voiding the unpaid invoice drops the pending swap: nothing charged, still Practice
      await stripe.invoices.voidInvoice(pending.invoice.id).catch((e) => {
        console.error("[plan-change] declined upgrade not voided:", e?.message ?? e);
      });
      return answer("declined");
    }
    return answer("unknown");
  } catch (e) {
    console.error("[plan-change] upgrade failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: FAILED };
  }
}

/** After the bank's approval on Stripe's page: whether Pro is on now. "paid" once Stripe says so
 *  (and our row is brought up to date), "confirm" while the payment still waits. */
export async function actionUpgradeCheck(input: unknown): Promise<UpgradeAnswer | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const plan = await current(who.student.clerkId);
    if (!plan) return { ok: false, error: NO_PLAN };
    const pro = await priceOf("pro", plan.term);
    const base = { ok: true as const, approveUrl: null, quote: null };
    if (onPro(plan.sub, pro)) {
      // the webhook may have saved our row already; the plan's own notes may still say Practice
      if (plan.row.plan_id !== "pro" || plan.sub.metadata?.planId !== "pro")
        await recordPro(plan, plan.sub);
      return { ...base, result: "paid" };
    }
    const pending = await pendingPayment(plan.sub);
    if (pending?.state === "confirm")
      return {
        ...base,
        result: "confirm",
        approveUrl: pending.invoice.hosted_invoice_url ?? null,
      };
    return { ...base, result: pending ? "declined" : "unknown" };
  } catch (e) {
    console.error("[plan-change] check failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "We couldn't check just now. Try again in a minute." };
  }
}

// ---------------------------------------------------------------- Pro to Practice

/** Sets a Pro plan to become Practice from its next payment. Nothing is charged or refunded now. */
export async function actionSwitchDown(
  input: unknown
): Promise<{ ok: true; on: string } | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const plan = await current(who.student.clerkId);
    if (!plan || plan.planId !== "pro") return { ok: false, error: NO_PLAN };
    const set = await switchOn(plan);
    if (set) return { ok: true, on: set };
    const blocked = blockedBy(plan.sub);
    if (blocked === "ending")
      return { ok: false, error: "Your plan is set to end. Keep it first, then switch." };
    if (blocked === "owing")
      return {
        ok: false,
        error: "Your last payment didn't go through. Pay it first, then switch.",
      };
    if (plan.sub.schedule) return { ok: false, error: FAILED };
    const [pro, practice] = await Promise.all([
      priceOf("pro", plan.term),
      priceOf("practice", plan.term),
    ]);
    // twice at once: Stripe refuses a second schedule on the same plan
    const schedule = await stripe.subscriptionSchedules.create({ from_subscription: plan.sub.id });
    const first = schedule.phases[0];
    if (!first) throw new Error("the schedule has no current phase");
    const updated = await stripe.subscriptionSchedules.update(schedule.id, {
      end_behavior: "release",
      phases: [
        {
          items: [{ price: pro.id, quantity: 1 }],
          start_date: first.start_date,
          end_date: first.end_date,
          proration_behavior: "none",
        },
        {
          items: [{ price: practice.id, quantity: 1 }],
          duration: { interval: "month", interval_count: plan.term === "quarter" ? 3 : 1 },
          proration_behavior: "none",
          metadata: { userId: plan.row.user_id, planId: "practice", term: plan.term },
        },
      ],
    });
    return { ok: true, on: iso(updated.phases[1]?.start_date ?? first.end_date) ?? "" };
  } catch (e) {
    console.error("[plan-change] switch failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: FAILED };
  }
}

/** Undoes a switch to Practice: the plan stays Pro and renews as before. */
export async function actionKeepPro(input: unknown): Promise<{ ok: true } | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const plan = await current(who.student.clerkId);
    if (!plan || plan.planId !== "pro") return { ok: false, error: NO_PLAN };
    await dropSchedule(plan.sub);
    return { ok: true };
  } catch (e) {
    console.error("[plan-change] keep Pro failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't go through. Try again in a moment." };
  }
}
