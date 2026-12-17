"use server";

/*
 * Karman's own billing page (founder, 2026-12-05), in place of Stripe's hosted one: read the plan,
 * card and receipts; end the plan at the close of its paid time, with the reason why; keep it after
 * all; and change the card. The rules that need no server are billing-model.ts.
 *
 * Who may act: the signed-in student whose renewing plan it is. An admin previewing a student can
 * read but not change anything (own-student.ts). Only the student's own `subscriptions` row is ever
 * touched, found by their Clerk id, never by an id sent from the page, and only a Practice or Pro
 * one (RENEWING_PLAN_IDS): a plan bought once (Cohort, Private) or given by a school has no row and
 * so no cancel, no card and nothing to change here. Nothing here charges a card, except one thing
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
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { pickSubscription } from "@/lib/billing/subscription-pick";
import { ownStudent, portalDb, viewedStudent, type Failure } from "./own-student";
import { emptySchema } from "./settings-schemas";
import {
  STRIPE_FEEDBACK,
  billingView,
  cancelInputSchema,
  cardSavedSchema,
  endsAt,
  type BillingCard,
  type BillingReceipt,
  type BillingView,
  RENEWING_PLAN_IDS,
} from "./billing-model";

const COLUMNS =
  "user_id, stripe_customer_id, stripe_subscription_id, plan_id, billing_term, status, current_period_end, cancel_at_period_end, cancel_at, created_at";

interface Row {
  user_id: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  plan_id: string;
  billing_term: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  cancel_at: string | null;
}

const LIVE = new Set(["active", "trialing", "past_due"]);
const isDev = (id: string) => id.startsWith("sub_dev") || id.startsWith("cus_dev");
const iso = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

/** The student's renewing plan: the newest live row, else the newest. */
async function planRow(clerkId: string): Promise<Row | null> {
  const { data, error } = await portalDb()
    .from("subscriptions")
    .select(COLUMNS)
    .eq("user_id", clerkId)
    .in("plan_id", [...RENEWING_PLAN_IDS])
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return pickSubscription((data ?? []) as Row[]);
}

function cardOf(pm: string | Stripe.PaymentMethod | null | undefined): BillingCard | null {
  if (!pm || typeof pm === "string" || !pm.card) return null;
  return {
    brand: pm.card.brand,
    last4: pm.card.last4,
    expMonth: pm.card.exp_month,
    expYear: pm.card.exp_year,
  };
}

/** What Stripe says about the plan's end, period and status, on top of our saved row. */
function stateOf(row: Row, sub: Stripe.Subscription): Row {
  return {
    ...row,
    status: sub.status,
    cancel_at_period_end: sub.cancel_at_period_end ?? false,
    cancel_at: iso(sub.cancel_at),
    current_period_end: iso(sub.items?.data?.[0]?.current_period_end) ?? row.current_period_end,
  };
}

/** The open payment of a plan whose last payment failed: Stripe's invoice id and what is owed. */
function openPayment(sub: Stripe.Subscription): { id: string; cents: number } | null {
  if (sub.status !== "past_due") return null;
  const inv = sub.latest_invoice;
  if (!inv || typeof inv === "string" || inv.status !== "open" || !inv.id) return null;
  return inv.amount_remaining > 0 ? { id: inv.id, cents: inv.amount_remaining } : null;
}

/** The subscription as Stripe has it now, with its card and its latest invoice. */
function liveSub(row: Row) {
  return stripe.subscriptions.retrieve(row.stripe_subscription_id, {
    expand: ["default_payment_method", "latest_invoice"],
  });
}

/** The card the plan is charged to: the subscription's own, else the customer's default. */
async function cardOnFile(row: Row, sub: Stripe.Subscription): Promise<BillingCard | null> {
  const own = cardOf(sub.default_payment_method);
  if (own) return own;
  const customer = await stripe.customers.retrieve(row.stripe_customer_id, {
    expand: ["invoice_settings.default_payment_method"],
  });
  if (customer.deleted) return null;
  return cardOf(customer.invoice_settings?.default_payment_method);
}

/** The plan's paid invoices, newest first, with Stripe's receipt page for each. */
async function receiptsOf(row: Row): Promise<BillingReceipt[]> {
  const list = await stripe.invoices.list({
    customer: row.stripe_customer_id,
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

/** The plan, its price, the next payment or the last day, the card and the receipts. Null when the
 *  student has no renewing plan (Free, a school's, a one-time purchase). */
export async function actionBillingDetails(
  input: unknown
): Promise<{ ok: true; view: BillingView | null } | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    const row = await planRow(who.student.clerkId);
    if (!row) return { ok: true, view: null };
    if (isDev(row.stripe_subscription_id) || isDev(row.stripe_customer_id))
      return { ok: true, view: billingView(row, { card: null, receipts: [] }) };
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
    const card = sub ? await cardOnFile(row, sub).catch(failed("card")) : null;
    const now = sub ? stateOf(row, sub) : row;
    return {
      ok: true,
      view: billingView(now, {
        card,
        receipts: receipts ?? [],
        trouble,
        due: sub ? openPayment(sub) : null,
      }),
    };
  } catch (e) {
    console.error("[billing] read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Your billing didn't load. Try again in a moment." };
  }
}

// ---------------------------------------------------------------- cancel and keep

/** Ends the plan at the close of its paid time and keeps the reason. Nothing is charged again; the
 *  plan stays open until `endsOn`, and can be kept until then. */
export async function actionCancelPlan(
  input: unknown
): Promise<{ ok: true; endsOn: string | null } | Failure> {
  const parsed = cancelInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick a reason first." };
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const saved = await planRow(who.student.clerkId);
    // Stripe's word on whether the plan already ends, not our table's (it can lag)
    const row =
      saved && !isDev(saved.stripe_subscription_id)
        ? stateOf(saved, await stripe.subscriptions.retrieve(saved.stripe_subscription_id))
        : saved;
    if (!row || !LIVE.has(row.status))
      return { ok: false, error: "There's no plan to cancel on this account." };
    if (endsAt(row)) return { ok: true, endsOn: endsAt(row) };
    let ends: string | null;
    if (isDev(row.stripe_subscription_id)) {
      if (process.env.NODE_ENV === "production")
        return { ok: false, error: "That plan can't be changed here." };
      const dev = { ...row, cancel_at_period_end: true };
      const { error } = await portalDb()
        .from("subscriptions")
        .update({ cancel_at_period_end: true })
        .eq("stripe_subscription_id", row.stripe_subscription_id)
        .eq("user_id", row.user_id);
      if (error) throw error;
      ends = endsAt(dev);
    } else {
      const sub = await stripe.subscriptions.update(row.stripe_subscription_id, {
        cancel_at_period_end: true,
        cancellation_details: {
          feedback: STRIPE_FEEDBACK[parsed.data.reason],
          ...(parsed.data.note ? { comment: parsed.data.note } : {}),
        },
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
    return { ok: true, endsOn: ends };
  } catch (e) {
    console.error("[billing] cancel failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't go through, and your plan hasn't changed. Try again." };
  }
}

/** Keeps a plan that was set to end: it renews again as before. */
export async function actionKeepPlan(
  input: unknown
): Promise<{ ok: true; renewsOn: string | null } | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const saved = await planRow(who.student.clerkId);
    // Stripe's word on whether and how the plan is set to end, not our table's (it can lag)
    const row =
      saved && !isDev(saved.stripe_subscription_id)
        ? stateOf(saved, await stripe.subscriptions.retrieve(saved.stripe_subscription_id))
        : saved;
    if (!row || !LIVE.has(row.status))
      return { ok: false, error: "This plan has already ended. Pick a plan to start again." };
    if (!endsAt(row)) return { ok: true, renewsOn: row.current_period_end };
    let renews = row.current_period_end;
    if (isDev(row.stripe_subscription_id)) {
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
      const sub = await stripe.subscriptions.update(
        row.stripe_subscription_id,
        row.cancel_at && !row.cancel_at_period_end
          ? { cancel_at: "" }
          : { cancel_at_period_end: false }
      );
      await saveCancelState(row, sub);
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
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await ownStudent();
  if (!who.ok) return who;
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
  try {
    const row = await planRow(who.student.clerkId);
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
      automatic_payment_methods: { enabled: true, allow_redirects: "never" },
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
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const row = await planRow(who.student.clerkId);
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
