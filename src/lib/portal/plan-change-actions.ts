"use server";

/*
 * Changing a renewing plan on Karman's own billing page, not Stripe's (billing test, 2026-12-17).
 * The rules and words that need no server are plan-change-model.ts.
 *
 * Who may act: whoever pays for the plan (billing-payer.ts): the student paying for themself, or
 * the paying parent from the parent portal, naming the child. Anyone else, and an admin
 * previewing, changes nothing. Only the student's own `subscriptions` row is used, found by their
 * Clerk id (a child is checked against the parent's links), never by an id sent from the page.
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
 *      and the plan stays Practice. A payment being processed is waiting, never voided. A payment
 *      the bank wants approved stays open on Stripe's page (its pending swap lasts about a day);
 *      once approved Stripe applies the swap and the webhook records Pro. Never approved, its
 *      invoice is voided once the swap is gone (upgrade-payment.ts).
 *   Only a plan paid by card (or Link) is upgraded here: a bank payment takes days, so the page
 *   asks for a card first.
 *   Twice: Stripe's idempotency key is the plan and its latest invoice, so a double press or a
 *   second tab with the same quote gets the first answer, and a second tab with another quote is
 *   refused by Stripe and then told where the plan stands. A plan set to end, or owing a payment,
 *   is not changed: the page says to keep it, or pay, first.
 *
 * Pro to Practice, from the next payment: a subscription schedule keeps Pro to the end of the
 * paid time, then bills Practice, keeping any discount. Nothing is charged or refunded now. Undo
 * lets the schedule go, and Pro renews as before.
 */
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import type { BillingTerm } from "@/lib/integrations/stripe/prices";
import { portalDb, type Failure } from "./own-student";
import { billingFor, notPayer, pays } from "./billing-payer";
import {
  LIVE,
  dropSchedule,
  isDev,
  iso,
  planRow,
  priceOf,
  scheduleSwitchDown,
  type Row,
} from "./billing-stripe";
import { paymentOf, voidAbandonedUpgrade, type UpgradePayment } from "./upgrade-payment";
import {
  blockedBy,
  quoteFresh,
  UPGRADE_BLOCK_WORDS,
  upgradeBlock,
  upgradeInputSchema,
  type ChangeState,
  type UpgradeAnswer,
  type UpgradeQuote,
} from "./plan-change-model";
import { childSchema, type RenewingPlanId } from "./billing-model";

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
    expand: ["latest_invoice", "schedule", "default_payment_method"],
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

/** The plan, once the server has checked the signed-in account pays for it. `change`: refused
 *  while an admin previews. Null with no plan Stripe knows. */
async function planFor(
  child: string | undefined,
  change: boolean
): Promise<{ ok: true; plan: Plan | null } | Failure> {
  const who = await billingFor(child, change);
  if (!who.ok) return who;
  const plan = await current(who.student.clerkId);
  if (plan && !(await pays(plan.row, who.viewer))) return notPayer(who.viewer);
  return { ok: true, plan };
}

/** How the plan pays (Stripe's type name: "card", "link", "us_bank_account"...): its own way to
 *  pay, else the customer's default. Null with none. */
async function payType(plan: Plan): Promise<string | null> {
  const legacy = (id: string | { id: string } | null | undefined) => {
    const ref = typeof id === "string" ? id : id?.id;
    return ref ? (ref.startsWith("card_") ? "card" : "bank_account") : null;
  };
  const own = plan.sub.default_payment_method;
  if (own)
    return typeof own === "string" ? (await stripe.paymentMethods.retrieve(own)).type : own.type;
  if (plan.sub.default_source) return legacy(plan.sub.default_source);
  const customer = await stripe.customers.retrieve(plan.row.stripe_customer_id, {
    expand: ["invoice_settings.default_payment_method"],
  });
  if (customer.deleted) return null;
  const pm = customer.invoice_settings?.default_payment_method;
  if (pm) return typeof pm === "string" ? (await stripe.paymentMethods.retrieve(pm)).type : pm.type;
  return legacy(customer.default_source);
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

/** The pending upgrade's payment, when there is one: the bank wants it approved ("confirm"), it
 *  is being processed ("waiting"), or it failed ("declined"). Read from Stripe, never guessed. */
async function pendingPayment(
  sub: Stripe.Subscription
): Promise<{ state: UpgradePayment; invoice: Stripe.Invoice } | null> {
  const invoice = invoiceOf(sub);
  if (!sub.pending_update || !invoice?.id || invoice.status !== "open") return null;
  return { state: await paymentOf(invoice.id), invoice };
}

/** A declined upgrade: voiding its unpaid invoice drops the pending swap. Nothing is charged, and
 *  the plan stays Practice. */
async function voidDeclined(invoice: Stripe.Invoice) {
  if (!invoice.id) return;
  await stripe.invoices.voidInvoice(invoice.id).catch((e) => {
    console.error("[plan-change] declined upgrade not voided:", e?.message ?? e);
  });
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
 *  waiting for the bank. Null with no renewing plan Stripe knows, or one someone else pays for. */
export async function actionChangeState(
  input: unknown
): Promise<{ ok: true; state: ChangeState | null } | Failure> {
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Try that again." };
  try {
    const who = await billingFor(parsed.data.child, false);
    if (!who.ok) return who;
    const plan = await current(who.student.clerkId);
    if (!plan || !(await pays(plan.row, who.viewer))) return { ok: true, state: null };
    // an upgrade the bank never approved: its swap is gone, so its invoice goes too
    if (!plan.sub.pending_update)
      await voidAbandonedUpgrade(plan.sub).catch((e) =>
        console.error("[plan-change] abandoned upgrade not voided:", e?.message ?? e)
      );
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
        waiting: pending?.state === "waiting",
        upgradeBlocked: plan.planId === "practice" ? upgradeBlock(await payType(plan)) : null,
      },
    };
  } catch (e) {
    console.error("[plan-change] read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Your plan's options didn't load. Try again in a moment." };
  }
}

// ---------------------------------------------------------------- Practice to Pro

/** Why this Practice plan cannot move to Pro now, in words, or null. */
async function upgradeRefusal(plan: Plan): Promise<string | null> {
  const blocked = blockedBy(plan.sub);
  if (blocked === "ending") return "Your plan is set to end. Keep it first, then upgrade.";
  if (blocked === "owing")
    return "Your last payment didn't go through. Pay it first, then upgrade.";
  if (plan.sub.pending_update) return "An upgrade is already waiting for your bank.";
  const pay = upgradeBlock(await payType(plan));
  return pay ? UPGRADE_BLOCK_WORDS[pay] : null;
}

/** What Stripe would charge today to move this Practice plan to Pro, and Pro's price after. */
export async function actionUpgradeQuote(
  input: unknown
): Promise<{ ok: true; quote: UpgradeQuote } | Failure> {
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Try that again." };
  try {
    const found = await planFor(parsed.data.child, true);
    if (!found.ok) return found;
    const plan = found.plan;
    if (!plan) return { ok: false, error: NO_PLAN };
    if (plan.planId === "pro") return { ok: false, error: "You're already on Pro." };
    const refused = await upgradeRefusal(plan);
    if (refused) return { ok: false, error: refused };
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
  const answer = (
    result: UpgradeAnswer["result"],
    more: Partial<Omit<UpgradeAnswer, "ok" | "result">> = {}
  ): UpgradeAnswer => ({ ok: true, result, approveUrl: null, quote: null, ...more });
  try {
    const found = await planFor(parsed.data.child, true);
    if (!found.ok) return found;
    const plan = found.plan;
    if (!plan) return { ok: false, error: NO_PLAN };
    const pro = await priceOf("pro", plan.term);
    // already done (a second tab, a press after the first answer): Stripe's word
    if (onPro(plan.sub, pro)) return answer("paid");
    const waiting = await pendingPayment(plan.sub);
    if (waiting?.state === "confirm")
      return answer("confirm", { approveUrl: waiting.invoice.hosted_invoice_url ?? null });
    if (waiting?.state === "waiting") return answer("waiting");
    if (plan.planId !== "practice") return { ok: false, error: NO_PLAN };
    const refused = await upgradeRefusal(plan);
    if (refused) return { ok: false, error: refused };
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
    if (pending?.state === "waiting") return answer("waiting");
    if (pending?.state === "declined") {
      await voidDeclined(pending.invoice);
      return answer("declined");
    }
    return answer("unknown");
  } catch (e) {
    console.error("[plan-change] upgrade failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: FAILED };
  }
}

/** After the bank's approval on Stripe's page: whether Pro is on now. "paid" once Stripe says so
 *  (and our row is brought up to date), "confirm" or "waiting" while the payment still waits, and
 *  "declined" (its invoice voided) once the bank said no. */
export async function actionUpgradeCheck(input: unknown): Promise<UpgradeAnswer | Failure> {
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Try that again." };
  try {
    const found = await planFor(parsed.data.child, true);
    if (!found.ok) return found;
    const plan = found.plan;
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
    if (pending?.state === "waiting") return { ...base, result: "waiting" };
    if (pending?.state === "declined") {
      await voidDeclined(pending.invoice);
      return { ...base, result: "declined" };
    }
    // the swap is gone (it expired unapproved): its invoice goes too
    await voidAbandonedUpgrade(plan.sub);
    return { ...base, result: "unknown" };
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
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Try that again." };
  try {
    const found = await planFor(parsed.data.child, true);
    if (!found.ok) return found;
    const plan = found.plan;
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
    return { ok: true, on: await scheduleSwitchDown(plan.sub, plan.term, plan.row.user_id) };
  } catch (e) {
    console.error("[plan-change] switch failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: FAILED };
  }
}

/** Undoes a switch to Practice: the plan stays Pro and renews as before. */
export async function actionKeepPro(input: unknown): Promise<{ ok: true } | Failure> {
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Try that again." };
  try {
    const found = await planFor(parsed.data.child, true);
    if (!found.ok) return found;
    const plan = found.plan;
    if (!plan || plan.planId !== "pro") return { ok: false, error: NO_PLAN };
    await dropSchedule(plan.sub);
    return { ok: true };
  } catch (e) {
    console.error("[plan-change] keep Pro failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't go through. Try again in a moment." };
  }
}
