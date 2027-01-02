// What the made-up Stripe does with money: payments, plans and their renewals, installments, refunds and
// disputes. "Now" is always the real time, so a renewal is asked for by a test instead of waited for.
import { STRIPE_PRICES, type StripePriceSpec } from "@/lib/integrations/stripe/prices";
import { all, get, newId, now, put, shown, tell, type Obj } from "./store";

const DAY = 86_400;

/** Our prices, as the set-up script makes them in Stripe. */
export function seedPrices() {
  for (const s of STRIPE_PRICES as readonly StripePriceSpec[])
    put({
      id: `price_${s.lookupKey}`,
      object: "price",
      active: true,
      currency: "usd",
      unit_amount: s.amount * 100,
      lookup_key: s.lookupKey,
      type: s.intervalMonths || s.intervalWeeks ? "recurring" : "one_time",
      recurring: s.intervalWeeks
        ? { interval: "week", interval_count: s.intervalWeeks }
        : s.intervalMonths
          ? { interval: "month", interval_count: s.intervalMonths }
          : null,
      metadata: { plan_id: s.planId, term: s.term },
      product: `prod_${s.planId}`,
    });
}

/** The codes a test can type, and what they take off. */
export const CODES: Record<string, number> = { SAVE10: 10, HALF50: 50, FREE100: 100 };

/** Stripe's own test card numbers. */
export type Refusal = { code: string; message: string } | null;
export function refusalOf(number: string): Refusal {
  const n = number.replace(/\D/g, "");
  const declined = { code: "card_declined", message: "Your card was declined." };
  if (n === "4000000000000002") return declined;
  if (n === "4000000000009995")
    return { code: "card_declined", message: "Your card has insufficient funds." };
  if (n === "4000000000000069") return { code: "expired_card", message: "Your card has expired." };
  if (n === "4000000000000127")
    return { code: "incorrect_cvc", message: "Your card's security code is incorrect." };
  return null;
}
/** Saves without trouble, and is refused when it is charged. */
const refusedLater = (pm: Obj | undefined) =>
  pm?.card?.last4 === "0341" || pm?.made_to_fail === true;

export function payMethod(kind: string, number: string, customer: string | null): Obj {
  const n = number.replace(/\D/g, "") || "4242424242424242";
  const base = { id: newId("pm"), object: "payment_method", created: now(), customer };
  if (kind === "us_bank_account")
    return put({
      ...base,
      type: kind,
      us_bank_account: { fingerprint: `bank${n.slice(-4)}`, last4: n.slice(-4) },
    });
  if (kind === "cashapp")
    return put({ ...base, type: kind, cashapp: { buyer_id: `cash_${customer}` } });
  if (kind !== "card") return put({ ...base, type: kind, [kind]: {} });
  return put({
    ...base,
    type: "card",
    card: {
      brand: n.startsWith("5") ? "mastercard" : "visa",
      last4: n.slice(-4),
      exp_month: 12,
      exp_year: 2031,
      fingerprint: `fp_${n}`,
    },
  });
}

/** Takes money: a payment and its charge, or a refused payment. */
function charge(amount: number, customer: string, pm: Obj, more: Obj = {}) {
  const ok = !refusedLater(pm);
  const pi: Obj = put({
    id: newId("pi"),
    object: "payment_intent",
    amount,
    amount_received: ok ? amount : 0,
    currency: "usd",
    customer,
    created: now(),
    livemode: false,
    metadata: {},
    description: null,
    payment_method: pm.id,
    status: ok ? "succeeded" : "requires_payment_method",
    latest_charge: null,
    ...more,
  });
  pi.client_secret = `${pi.id}_secret_made_up`;
  const ch = put({
    id: newId("ch"),
    object: "charge",
    amount,
    amount_refunded: 0,
    refunded: false,
    disputed: false,
    paid: ok,
    status: ok ? "succeeded" : "failed",
    created: now(),
    currency: "usd",
    customer,
    metadata: { ...pi.metadata },
    description: pi.description,
    payment_intent: pi.id,
    payment_method: pm.id,
    receipt_url: `${process.env.FAKE_STRIPE_URL ?? "http://localhost:4242"}/receipt/${pi.id}`,
    billing_details: { name: null, email: get(customer)?.email ?? null, phone: null },
  });
  pi.latest_charge = ch.id;
  return { pi, ch, ok };
}

const monthsAfter = (from: number, months: number) => {
  const d = new Date(from * 1000);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(
    Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())
  );
  return Math.floor(d.getTime() / 1000);
};
const periodAfter = (from: number, price: Obj) =>
  price.recurring?.interval === "week"
    ? from + price.recurring.interval_count * 7 * DAY
    : monthsAfter(from, price.recurring?.interval_count ?? 1);

const itemOf = (sub: Obj) => sub.items.data[0];
const holdsNew = (sub: Obj, start: number, end: number) =>
  Object.assign(itemOf(sub), { current_period_start: start, current_period_end: end });

/** An invoice for a plan, paid at once or refused. */
function bill(
  sub: Obj,
  amount: number,
  reason: string,
  last = false
): { invoice: Obj; ok: boolean } {
  const pm = get(sub.default_payment_method)!;
  const invoice: Obj = put({
    id: newId("in"),
    object: "invoice",
    subscription: sub.id,
    customer: sub.customer,
    customer_email: get(sub.customer)?.email ?? null,
    customer_phone: null,
    created: now(),
    currency: "usd",
    status: "open",
    amount_due: amount,
    amount_paid: 0,
    amount_remaining: amount,
    total: amount,
    attempted: true,
    attempt_count: 1,
    next_payment_attempt: null,
    billing_reason: reason,
    period_end: now(),
    hosted_invoice_url: "",
    invoice_pdf: null,
    status_transitions: { paid_at: null },
    parent: {
      type: "subscription_details",
      subscription_details: { subscription: sub.id, metadata: { ...sub.metadata } },
    },
    lines: { object: "list", data: [{ period: { end: itemOf(sub).current_period_end } }] },
  });
  invoice.hosted_invoice_url = `${process.env.FAKE_STRIPE_URL ?? "http://localhost:4242"}/invoice/${invoice.id}`;
  sub.latest_invoice = invoice.id;
  const ok = settleInvoice(invoice, pm, last);
  return { invoice, ok };
}
export function settleInvoice(invoice: Obj, pm: Obj, last = false): boolean {
  const amount = invoice.amount_remaining;
  const paid = amount === 0 ? { ok: true, pi: null } : charge(amount, invoice.customer, pm);
  if (paid.pi)
    put({
      id: newId("inpay"),
      object: "invoice_payment",
      invoice: invoice.id,
      payment: { type: "payment_intent", payment_intent: paid.pi.id },
    });
  if (paid.ok)
    Object.assign(invoice, {
      status: "paid",
      amount_paid: invoice.amount_due,
      amount_remaining: 0,
      next_payment_attempt: null,
      status_transitions: { paid_at: now() },
    });
  else invoice.next_payment_attempt = last ? null : now() + 3 * DAY;
  return paid.ok;
}

export function newSubscription(o: {
  customer: string;
  price: Obj;
  metadata: Obj;
  pm: Obj;
  trialDays?: number;
  discount?: number;
  schedule?: string;
}): Obj {
  const t = now();
  const trialEnd = o.trialDays ? t + o.trialDays * DAY : null;
  const sub: Obj = put({
    id: newId("sub"),
    object: "subscription",
    status: trialEnd ? "trialing" : "active",
    customer: o.customer,
    created: t,
    start_date: t,
    metadata: { ...o.metadata },
    default_payment_method: o.pm.id,
    cancel_at_period_end: false,
    cancel_at: null,
    canceled_at: null,
    ended_at: null,
    trial_end: trialEnd,
    trial_start: trialEnd ? t : null,
    cancellation_details: { comment: null, feedback: null, reason: null },
    pause_collection: null,
    schedule: o.schedule ?? null,
    test_clock: null,
    latest_invoice: null,
    currency: "usd",
    items: {
      object: "list",
      data: [
        {
          id: newId("si"),
          object: "subscription_item",
          price: shown(o.price),
          quantity: 1,
          current_period_start: t,
          current_period_end: trialEnd ?? periodAfter(t, o.price),
        },
      ],
    },
  });
  const full = o.price.unit_amount;
  const due = trialEnd ? 0 : Math.round(full * (1 - (o.discount ?? 0) / 100));
  // a code typed on the payment page comes off the first payment that is not $0
  if (trialEnd) sub.off_first = o.discount ?? 0;
  const { invoice, ok } = bill(sub, due, "subscription_create");
  if (!ok) sub.status = "incomplete";
  tell("customer.subscription.created", sub);
  tell(ok ? "invoice.paid" : "invoice.payment_failed", invoice);
  return sub;
}

/** Writes changes to a plan and tells the site what changed. */
export function change(sub: Obj, set: Obj) {
  const before: Obj = {};
  for (const [k, v] of Object.entries(set))
    if (JSON.stringify(sub[k]) !== JSON.stringify(v)) before[k] = structuredClone(sub[k]);
  Object.assign(sub, set);
  if (Object.keys(before).length) tell("customer.subscription.updated", sub, before);
}
export function endPlan(sub: Obj, reason = "cancellation_requested") {
  if (sub.status === "canceled") return;
  Object.assign(sub, {
    status: "canceled",
    ended_at: now(),
    canceled_at: sub.canceled_at ?? now(),
    cancellation_details: { ...sub.cancellation_details, reason },
  });
  tell("customer.subscription.deleted", sub);
}

/** What the plan's next payment will be. */
export const nextDue = (sub: Obj, from: number = itemOf(sub).current_period_end): number => {
  const { price } = itemOf(sub);
  const whole = price.unit_amount * (1 - (sub.off_first ?? 0) / 100);
  // an end inside the next period shortens it, and its payment (docs.stripe.com/billing/subscriptions/cancel)
  const to = periodAfter(from, price);
  const left =
    sub.cancel_at && sub.cancel_at > from ? Math.min(1, (sub.cancel_at - from) / (to - from)) : 1;
  return Math.round(whole * left);
};

/** The period that starts now, cut short by an end that falls inside it. */
const startsNow = (sub: Obj) => {
  const to = periodAfter(now(), itemOf(sub).price);
  holdsNew(sub, now(), sub.cancel_at && sub.cancel_at > now() ? Math.min(to, sub.cancel_at) : to);
};

/** The end of the time paid for arrives: the plan ends, or its next payment is taken. */
export function renew(sub: Obj, o: { refuse?: boolean; last?: boolean } = {}) {
  if (
    sub.cancel_at_period_end ||
    (sub.cancel_at && sub.cancel_at <= itemOf(sub).current_period_end)
  )
    return endPlan(sub);
  const plan = get(sub.schedule);
  const next = plan?.from_subscription ? plan.phases?.[1] : null;
  const was = { status: sub.status, items: structuredClone(sub.items) };
  if (next) {
    itemOf(sub).price = shown(get(next.items[0].price)!);
    Object.assign(sub.metadata, next.metadata ?? {});
  }
  startsNow(sub);
  if (sub.pause_collection) return tell("customer.subscription.updated", sub, was);
  const pm = get(sub.default_payment_method)!;
  if (o.refuse !== undefined) pm.made_to_fail = o.refuse;
  const { invoice, ok } = bill(sub, nextDue(sub, now()), "subscription_cycle", o.last);
  sub.off_first = 0;
  sub.status = ok ? "active" : "past_due";
  sub.trial_end = sub.trial_end && sub.trial_end > now() ? now() : sub.trial_end;
  tell("customer.subscription.updated", sub, was);
  tell(ok ? "invoice.paid" : "invoice.payment_failed", invoice);
}
/** Stripe tries an unpaid invoice again. */
export function retryInvoice(invoice: Obj, o: { refuse?: boolean; last?: boolean } = {}) {
  const sub = get(invoice.subscription)!;
  const pm = get(sub.default_payment_method)!;
  if (o.refuse !== undefined) pm.made_to_fail = o.refuse;
  invoice.attempt_count += 1;
  const ok = settleInvoice(invoice, pm, o.last);
  tell(ok ? "invoice.paid" : "invoice.payment_failed", invoice);
  if (ok && sub.status !== "canceled") change(sub, { status: "active" });
}
/** The free days end now, asked for by the site: the first payment is taken at once. */
export function endFreeDays(sub: Obj, metadata: Obj) {
  const was = { status: sub.status, trial_end: sub.trial_end };
  Object.assign(sub, { trial_end: now(), metadata: { ...sub.metadata, ...metadata } });
  startsNow(sub);
  const { invoice, ok } = bill(sub, nextDue(sub, now()), "subscription_update");
  sub.off_first = 0;
  sub.status = ok ? "active" : "past_due";
  tell("customer.subscription.updated", sub, was);
  tell(ok ? "invoice.paid" : "invoice.payment_failed", invoice);
}

/** The next of the cohort's installments falls due. */
export function runSchedule(plan: Obj, o: { refuse?: boolean; last?: boolean } = {}) {
  const phase = plan.phases[0];
  if (!plan.subscription) {
    const pm = get(
      plan.default_settings.default_payment_method ??
        get(plan.customer)?.invoice_settings?.default_payment_method
    )!;
    if (o.refuse !== undefined) pm.made_to_fail = o.refuse;
    const sub = newSubscription({
      customer: plan.customer,
      price: get(phase.items[0].price)!,
      metadata: phase.metadata ?? {},
      pm,
      schedule: plan.id,
    });
    if (sub.status === "incomplete") sub.status = "past_due";
    Object.assign(plan, { subscription: sub.id, status: "active", runs: 1 });
    sub.cancel_at = lastDay(1);
    return;
  }
  const sub = get(plan.subscription)!;
  if (sub.status === "canceled") return;
  if (plan.runs >= 3) {
    endPlan(sub, "schedule_end");
    return void (plan.status = "completed");
  }
  plan.runs += 1;
  // Stripe has the plan end by itself after its last payment
  const canceled = sub.cancel_at_period_end;
  if (!canceled) sub.cancel_at = lastDay(plan.runs) + 60;
  renew(sub, o);
  if (!canceled) sub.cancel_at = lastDay(plan.runs);
}
const lastDay = (paid: number) => now() + (3 - paid + 1) * 14 * DAY;

/** A payment page is paid. Throws Stripe's words when it is not. */
export function completeSession(
  s: Obj,
  o: { kind?: string; number?: string; phone?: string; email?: string }
): Obj {
  if (s.status !== "open") throw Object.assign(new Error("This checkout is no longer open."), {});
  const kind = o.kind ?? "card";
  const refusal = kind === "card" ? refusalOf(o.number ?? "") : null;
  if (refusal) throw Object.assign(new Error(refusal.message), { code: refusal.code });
  if (!s.customer)
    s.customer = put({
      id: newId("cus"),
      object: "customer",
      created: now(),
      email: o.email ?? s.customer_email ?? null,
      name: null,
      phone: null,
      metadata: {},
      invoice_settings: {},
    }).id;
  const pm = payMethod(kind, o.number ?? "", s.customer);
  const customer = get(s.customer)!;
  s.customer_details = {
    email: customer.email ?? o.email ?? null,
    phone: o.phone || null,
    name: customer.name ?? null,
  };
  const price = get(s.line_items.data[0].price.id)!;
  if (s.mode === "subscription") {
    const data = s.made_with.subscription_data ?? {};
    const sub = newSubscription({
      customer: s.customer,
      price,
      metadata: data.metadata ?? {},
      pm,
      trialDays: Number(data.trial_period_days ?? 0),
      discount: s.discount,
    });
    if (sub.status === "incomplete") {
      endPlan(sub, "payment_failed");
      throw Object.assign(new Error("Your card was declined."), { code: "card_declined" });
    }
    Object.assign(s, {
      subscription: sub.id,
      status: "complete",
      payment_status: data.trial_period_days ? "no_payment_required" : "paid",
    });
    tell("checkout.session.completed", s);
    return s;
  }
  const data = s.made_with.payment_intent_data ?? {};
  const bank = kind === "us_bank_account";
  if (s.amount_total === 0) {
    Object.assign(s, { status: "complete", payment_status: "no_payment_required" });
    tell("checkout.session.completed", s);
    return s;
  }
  const { pi, ch, ok } = charge(s.amount_total, s.customer, pm, {
    metadata: data.metadata ?? {},
    description: data.description ?? null,
  });
  if (!ok) throw Object.assign(new Error("Your card was declined."), { code: "card_declined" });
  if (bank) {
    Object.assign(pi, { status: "processing", latest_charge: null });
    Object.assign(ch, { status: "pending", paid: false });
  }
  Object.assign(s, {
    payment_intent: pi.id,
    status: "complete",
    payment_status: bank ? "unpaid" : "paid",
  });
  if (!bank) tell("payment_intent.succeeded", pi);
  tell("checkout.session.completed", s);
  return s;
}
/** A bank's money arrives, or never does. */
export function bankAnswers(s: Obj, ok: boolean) {
  const pi = get(s.payment_intent)!;
  const ch = all("charge", (c) => c.payment_intent === pi.id)[0]!;
  Object.assign(pi, {
    status: ok ? "succeeded" : "requires_payment_method",
    latest_charge: ch.id,
  });
  Object.assign(ch, { status: ok ? "succeeded" : "failed", paid: ok });
  if (ok) s.payment_status = "paid";
  tell(`checkout.session.async_payment_${ok ? "succeeded" : "failed"}`, s);
}

export function refund(ch: Obj, cents: number | null, more: Obj = {}): Obj {
  const amount = Math.min(cents ?? ch.amount, ch.amount - ch.amount_refunded);
  const before = ch.amount_refunded;
  const r = put({
    id: newId("re"),
    object: "refund",
    amount,
    charge: ch.id,
    payment_intent: ch.payment_intent,
    created: now(),
    status: "succeeded",
    reason: null,
    metadata: {},
    ...more,
  });
  ch.amount_refunded += amount;
  ch.refunded = ch.amount_refunded >= ch.amount;
  tell("charge.refunded", ch, { amount_refunded: before });
  return r;
}
export function dispute(ch: Obj, status = "needs_response"): Obj {
  ch.disputed = true;
  const d = put({
    id: newId("dp"),
    object: "dispute",
    amount: ch.amount,
    charge: ch.id,
    payment_intent: ch.payment_intent,
    created: now(),
    reason: "fraudulent",
    status,
    evidence_details: { due_by: now() + 10 * DAY },
  });
  tell("charge.dispute.created", d);
  return d;
}
