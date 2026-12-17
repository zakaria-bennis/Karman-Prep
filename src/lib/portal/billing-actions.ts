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
 * so no cancel, no card and nothing to change here. Nothing here charges a card.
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

/** The card the plan is charged to: the subscription's own, else the customer's default. */
async function cardOnFile(row: Row): Promise<BillingCard | null> {
  const sub = await stripe.subscriptions.retrieve(row.stripe_subscription_id, {
    expand: ["default_payment_method"],
  });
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

/** Saves what Stripe now says about the plan's end, without waiting for the webhook. */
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
  if (error) throw error;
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
    // Stripe not answering leaves the plan readable: the page says the rest didn't load
    let trouble = false;
    const [card, receipts] = await Promise.all([
      cardOnFile(row).catch((e) => {
        console.error("[billing] card read failed:", e instanceof Error ? e.message : e);
        trouble = true;
        return null;
      }),
      receiptsOf(row).catch((e) => {
        console.error("[billing] receipts read failed:", e instanceof Error ? e.message : e);
        trouble = true;
        return [];
      }),
    ]);
    return { ok: true, view: billingView(row, { card, receipts, trouble }) };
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
    const row = await planRow(who.student.clerkId);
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
    const row = await planRow(who.student.clerkId);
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
    if (!row || !LIVE.has(row.status) || isDev(row.stripe_customer_id) || !publishableKey)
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

/** After Stripe's frame says the card is saved: checks it with Stripe, then charges the plan to it
 *  from the next payment on. */
export async function actionCardSaved(
  input: unknown
): Promise<{ ok: true; card: BillingCard | null } | Failure> {
  const parsed = cardSavedSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That card wasn't saved. Try again." };
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const row = await planRow(who.student.clerkId);
    if (!row || !LIVE.has(row.status))
      return { ok: false, error: "There's no plan on this account." };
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
    await stripe.customers.update(row.stripe_customer_id, {
      invoice_settings: { default_payment_method: pm.id },
    });
    return { ok: true, card: cardOf(pm) };
  } catch (e) {
    console.error("[billing] card save failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That card wasn't saved. Try again in a moment." };
  }
}
