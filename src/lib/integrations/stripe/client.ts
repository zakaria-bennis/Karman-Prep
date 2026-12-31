// ============================================================
// Stripe utilities — server-side only
// ============================================================

import Stripe from "stripe";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { ONE_TRIAL_RULE, TERMS_EFFECTIVE } from "@/lib/marketing/offer";
import { type CohortPayment } from "./cohort-installments";
import { SEAT_TERMS } from "@/lib/plans/cohort-opening";
import { TRIAL_RULE } from "./schemas";
import {
  cohortInstallmentSpecs,
  findStripePrice,
  priceLabel,
  type StripePriceSpec,
} from "./prices";

/**
 * Card plus Stripe Link on every checkout. Founder, 2026-11-12: push Link, because a returning
 * Link customer has everything saved and finishes in a tap. Checkout puts the Link button above
 * the card form on its own; listing "link" next to "card" is what Stripe's docs require when
 * payment_method_types is given. Link must also be on in the Dashboard's payment method settings.
 */
export const CARD_METHODS = ["card", "link"] as const;

/**
 * One-payment checkouts (Cohort, Private 10, Private 20) name no payment methods: Stripe offers
 * whichever ones are switched on in the Dashboard's payment method settings and fit the payment
 * (card, Link, wallets, and pay-later ways such as Klarna and Afterpay). Naming one that the
 * account cannot use makes Stripe refuse the whole checkout, and on 2026-11-14 Affirm was
 * "Ineligible" on the live account. Subscriptions and the deposit keep CARD_METHODS.
 */

/** Server-side Stripe client. Never import in browser code.
 *
 *  Configured with the fetch-based HTTP client so it works in both
 *  Node (local dev) and Cloudflare Workers (prod via OpenNext). The
 *  default uses Node's http module which breaks on the edge runtime
 *  — fetch is portable everywhere. Webhook signature verification
 *  must use stripe.webhooks.constructEventAsync (Web Crypto under
 *  the hood) — see /api/stripe/webhook/route.ts. */
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-03-25.dahlia",
  typescript: true,
  httpClient: Stripe.createFetchHttpClient(
    process.env.NODE_ENV === "development" ? devFetch : undefined
  ),
});

/**
 * Local dev only. Under `next dev` on Node 25, the fetch Next wraps refuses the Content-Length
 * header Stripe's library sets on a POST ("invalid content-length header", measured 2026-12-19:
 * the header said 41 for a 41-character body), so every Stripe write failed locally. fetch sets
 * the length itself, so the header is dropped here. Production (Workers) keeps Stripe's own client.
 */
function devFetch(url: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  headers.delete("content-length");
  return fetch(url, { ...init, headers });
}

/**
 * The active Stripe price for a plan, found by its lookup key. Throws when
 * the price is missing (the setup script has not run against this Stripe
 * account) or when its amount or interval differs from offer.ts, so a
 * family is never charged a price the site does not show.
 */
export async function getCheckoutPrice(spec: StripePriceSpec): Promise<Stripe.Price> {
  // Speed (2026-11-23): one Stripe round trip saved per checkout. A checked price is kept for a
  // few minutes in this server instance, once read: a request on Cloudflare Workers must not await a lookup
  // that another one started. A failed lookup is not kept.
  const key = `${spec.lookupKey}|${spec.amount}|${spec.intervalMonths}|${spec.intervalWeeks}`;
  const hit = priceCache.get(key);
  if (hit && Date.now() - hit.at < PRICE_CACHE_MS) return hit.price;
  const price = await fetchCheckoutPrice(spec);
  priceCache.set(key, { at: Date.now(), price });
  return price;
}

const PRICE_CACHE_MS = 5 * 60_000;
const priceCache = new Map<string, { at: number; price: Stripe.Price }>();

async function fetchCheckoutPrice(spec: StripePriceSpec): Promise<Stripe.Price> {
  const { data } = await stripe.prices.list({
    lookup_keys: [spec.lookupKey],
    active: true,
    limit: 1,
  });
  const price = data[0];
  if (!price) {
    throw new Error(
      `No active Stripe price has lookup key ${spec.lookupKey}. Run scripts/stripe/setup-test-products.mjs.`
    );
  }
  const months = price.recurring ? price.recurring.interval_count : null;
  const sameInterval = spec.intervalWeeks
    ? price.recurring?.interval === "week" && months === spec.intervalWeeks
    : spec.intervalMonths === null
      ? price.type === "one_time"
      : price.recurring?.interval === "month" && months === spec.intervalMonths;
  if (price.unit_amount !== spec.amount * 100 || price.currency !== "usd" || !sameInterval) {
    throw new Error(
      `Stripe price ${price.id} (${spec.lookupKey}) does not match offer.ts (${priceLabel(spec)}). Run scripts/stripe/setup-test-products.mjs.`
    );
  }
  return price;
}

/**
 * Creates a Stripe Checkout Session for one plan. Renewing plans use
 * `mode: "subscription"`, one-payment plans `mode: "payment"`. The same
 * metadata goes on the session and on the subscription or payment, so
 * the webhook can tell who bought what.
 */
/** The expiry every dated payment page gets (Unix seconds, from sale-window.ts pageExpiry): a seat
 *  or package page stops taking payment at its cutoff. None means Stripe's own 24 hours. */
const expiry = (expiresAt?: number) => (expiresAt ? { expires_at: expiresAt } : {});
/** Kept on every payment: which terms the buyer agreed to. The sentence is above Stripe's own Pay
 *  button (said, below), or under ours (PayStage, reserve-copy.ts payPage.agree). */
const AGREED = { terms: TERMS_EFFECTIVE } as const;
const AGREE_LINE =
  "By paying, you agree to Karman's Terms of Service (karmanprep.com/terms) and Privacy Policy (karmanprep.com/privacy).";
/** The lines at Stripe's Pay button (Stripe allows 1,200 characters): what this payment ends, when it
 *  ends something, then the terms. */
const said = (notice?: string | null) => ({
  custom_text: {
    submit: { message: [notice, AGREE_LINE].filter(Boolean).join(" ").slice(0, 1200) },
  },
});

export async function createCheckoutSession({
  customerId,
  customerEmail,
  spec,
  userId,
  cohortId,
  programId,
  payment,
  successUrl,
  cancelUrl,
  expiresAt,
  notice,
  trialDays,
}: {
  /** The payer's Stripe customer. Left out for a parent paying from a student's link with no account of
   *  their own (checkout/parent-pay.ts): Stripe makes one from the email they give it. */
  customerId?: string;
  /** Fills in that email when it is known. */
  customerEmail?: string | null;
  /** Free days before a renewing plan's first payment (PRO_TRIAL). */
  trialDays?: number;
  spec: StripePriceSpec;
  userId: string;
  /** Said above Stripe's Pay button: a Pro plan this payment ends (endsOnPaymentLine). */
  notice?: string | null;
  /** The cohort a Cohort seat is for, when the family picked one. */
  cohortId?: string;
  /** That cohort's class in offer.ts: the deposit's installments follow its dates (installment-schedule.ts). */
  programId?: string;
  /** Cohort only: "installments" for the $95 deposit and three payments two weeks apart. */
  payment?: CohortPayment;
  successUrl: string;
  cancelUrl: string;
  /** When the page stops taking payment: a Cohort seat at midnight Central as its SAT day starts. */
  expiresAt?: number;
}) {
  const cohort: Record<string, string> =
    spec.planId === "cohort" && cohortId ? { cohort_id: cohortId } : {};

  // The cohort's instalment plan: the $95 deposit now, with the card saved for the three
  // $300 payments, two weeks apart, that the webhook schedules from the cohort's start.
  if (spec.planId === "cohort" && payment === "installments") {
    const deposit = await getCheckoutPrice(cohortInstallmentSpecs().deposit);
    const metadata = {
      ...AGREED,
      userId,
      planId: spec.planId,
      term: "installments",
      ...SEAT_TERMS,
      ...cohort,
      ...(programId ? { programId } : {}),
    };
    return stripe.checkout.sessions.create({
      customer: customerId,
      mode: "payment",
      payment_method_types: [...CARD_METHODS],
      line_items: [{ price: deposit.id, quantity: 1 }],
      payment_intent_data: {
        setup_future_usage: "off_session",
        description: `${PLAN_NAMES.cohort}, deposit`,
        metadata,
      },
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata,
      ...expiry(expiresAt),
      ...said(notice),
    });
  }

  const price = await getCheckoutPrice(spec);
  const metadata = {
    ...AGREED,
    userId,
    planId: spec.planId,
    term: spec.term,
    ...(spec.planId === "cohort" ? SEAT_TERMS : {}),
    ...cohort,
    ...(spec.planId === "cohort" && programId ? { programId } : {}),
  };
  const shared: Stripe.Checkout.SessionCreateParams = {
    ...(customerId
      ? { customer: customerId }
      : customerEmail
        ? { customer_email: customerEmail }
        : {}),
    payment_method_types: [...CARD_METHODS],
    line_items: [{ price: price.id, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata,
    allow_promotion_codes: true,
    ...expiry(expiresAt),
    ...said(notice),
  };

  if (spec.intervalMonths) {
    return stripe.checkout.sessions.create({
      ...shared,
      mode: "subscription",
      // the way to pay is kept and nothing is charged until the free days are up
      ...(trialDays
        ? {
            ...trialMethods(await payWays()),
            metadata: { ...metadata, trial: String(trialDays) },
            ...said([ONE_TRIAL_RULE, notice].filter(Boolean).join(" ")),
          }
        : {}),
      subscription_data: {
        metadata: {
          ...AGREED,
          userId,
          planId: spec.planId,
          term: spec.term,
          ...(trialDays ? TRIAL_RULE : {}),
        },
        ...(trialDays ? { trial_period_days: trialDays } : {}),
      },
    });
  }
  return stripe.checkout.sessions.create({
    ...shared,
    payment_method_types: undefined,
    mode: "payment",
    // A card used here is kept on file (founder, 2026-11-17: a Private family adding hours later
    // should be charged in one press). Asked of cards only, so the pay-later ways stay offered.
    payment_method_options: { card: { setup_future_usage: "on_session" } },
    // The admin scholarship payout refunds the cohort price by cohort_id.
    payment_intent_data: {
      description: PLAN_NAMES[spec.planId],
      metadata: { ...AGREED, userId, planId: spec.planId, ...cohort },
    },
  });
}

/**
 * Checkout for a cohort seat reserved from the marketing site, before the student has an account
 * (src/lib/reserve). The same prices and payment methods as a signed-in cohort checkout; the metadata
 * carries the reservation instead of a user, and the webhook settles it by that id.
 * The payment is taken on our own page (/reserve/pay): the session is made for Stripe's fields to be
 * placed inside it (ui_mode "elements"), and its client secret is what that page opens them with.
 * The page is laid out like Stripe's own (founder, 2026-11-26): one-tap buttons, then one list of ways.
 * It opens two checkouts for the same seat, and whichever is paid settles it:
 *   - the list: the card, and for a seat paid in full the other ways this account can take (a deposit
 *     keeps to the card, which stays on file for the payments that follow). Link is kept out of it,
 *     because inside the card form Link adds a "save my information" box that asks for the phone again
 *     and blocks the payment until it is filled (tried 2026-11-26).
 *   - `tap`: Link with the card behind it, which is what the one-tap buttons need (Link, Apple Pay,
 *     Google Pay).
 */
export async function createReservationCheckoutSession({
  customerId,
  reservationId,
  programId,
  payment,
  returnUrl,
  receiptEmail,
  tap = false,
  expiresAt,
}: {
  customerId: string;
  reservationId: string;
  /** When the page stops taking payment (Unix seconds): registration closing within the day
   *  (src/lib/reserve/programs.ts). Stripe's own 24 hours otherwise. */
  expiresAt?: number;
  /** The email shown on the payment page: Stripe sends the receipt there. */
  receiptEmail: string;
  programId: string;
  payment: CohortPayment;
  /** Where Stripe sends the family once the payment is made. */
  returnUrl: string;
  /** The checkout behind the one-tap buttons, opened beside the seat's own each time the page is. */
  tap?: boolean;
}) {
  const metadata = {
    ...AGREED,
    reservationId,
    planId: "cohort",
    term: payment,
    ...SEAT_TERMS,
    programId,
    ...(tap ? { way: "tap" } : {}),
  };
  const full = payment !== "installments";
  const shared = {
    customer: customerId,
    ui_mode: "elements" as const,
    return_url: returnUrl,
    metadata,
    ...expiry(expiresAt),
    ...(await offered(tap, full ? await payWays() : [])),
  };
  if (!full) {
    const deposit = await getCheckoutPrice(cohortInstallmentSpecs().deposit);
    return stripe.checkout.sessions.create({
      ...shared,
      mode: "payment",
      line_items: [{ price: deposit.id, quantity: 1 }],
      payment_intent_data: {
        setup_future_usage: "off_session",
        receipt_email: receiptEmail,
        description: `${PLAN_NAMES.cohort}, deposit`,
        metadata,
      },
    });
  }
  const spec = findStripePrice("cohort");
  if (!spec) throw new Error("The cohort has no Stripe price in prices.ts");
  const price = await getCheckoutPrice(spec);
  return stripe.checkout.sessions.create({
    ...shared,
    mode: "payment",
    allow_promotion_codes: true,
    line_items: [{ price: price.id, quantity: 1 }],
    payment_intent_data: { receipt_email: receiptEmail, description: PLAN_NAMES.cohort, metadata },
  });
}

/** Checkout for Private hours bought before the student has an account (src/lib/private-orders): a package at its
 *  own price, or the founder's hours and discount at `cents`. Two a page, as a seat's: the list of ways and
 *  `tap`. `once` makes two tabs opening the page at one moment share a checkout. */
export async function createOrderCheckout(o: {
  customerId: string;
  orderId: string;
  pack: "private-10" | "private-20";
  /** A package bought on the site; null: the founder's own link. */
  spec: StripePriceSpec | null;
  hours: number;
  cents: number;
  buyerId: string | null;
  receiptEmail: string;
  returnUrl: string;
  tap: boolean;
  expiresAt?: number;
  once: string;
}) {
  const metadata = {
    ...AGREED,
    orderId: o.orderId,
    planId: o.pack,
    hours: String(o.hours),
    ...(o.buyerId ? { buyerId: o.buyerId } : {}),
    ...(o.tap ? { way: "tap" } : {}),
  };
  const name = o.spec ? PLAN_NAMES[o.pack] : `Private tutoring, ${o.hours} hours`;
  return stripe.checkout.sessions.create(
    {
      customer: o.customerId,
      ui_mode: "elements",
      return_url: o.returnUrl,
      mode: "payment",
      metadata,
      ...(o.spec ? { allow_promotion_codes: true } : {}),
      line_items: [
        o.spec
          ? { price: (await getCheckoutPrice(o.spec)).id, quantity: 1 }
          : {
              price_data: { currency: "usd", unit_amount: o.cents, product_data: { name } },
              quantity: 1,
            },
      ],
      payment_method_options: { card: { setup_future_usage: "on_session" } },
      payment_intent_data: { receipt_email: o.receiptEmail, description: name, metadata },
      ...expiry(o.expiresAt),
      ...(await offered(o.tap, await payWays())),
    },
    { idempotencyKey: o.once }
  );
}

/** What one of the page's two checkouts offers (see createReservationCheckoutSession), and that both
 *  take the mobile number: asked on our page above the list, or given by the wallet in one tap. */
async function offered(tap: boolean, ways: PayWay[], trial = false) {
  return {
    phone_number_collection: { enabled: true },
    ...(trial
      ? trialMethods(tap ? [] : ways)
      : tap
        ? { payment_method_types: [...CARD_METHODS] }
        : {
            payment_method_types: ["card" as const, ...ways],
            wallet_options: { link: { display: "never" as const } },
          }),
  };
}

/** How free days are started: a card (Apple Pay and Google Pay carry one) or Cash App. Never Link: Stripe
 *  tells its accounts apart by email only, so a new email would be a new trial (billing/one-trial.ts). */
const trialMethods = (ways: PayWay[]) => ({
  payment_method_types: ["card" as const, ...ways.filter((w) => TRIAL_WAYS.has(w))],
  wallet_options: { link: { display: "never" as const } },
});

/**
 * Checkout for a student's plan paid on our own page (/checkout/pay), the way a cohort seat is
 * (founder, 2026-11-26): a renewing plan (Pro), or a private package bought without a call
 * (Private 10, Private 20; founder, 2026-11-28). Stripe's fields go inside our page, so the session is
 * made in ui_mode "elements". The page opens two, as a seat's does: the list of ways (for a renewing
 * plan the ways in NOT_FOR_RENEWING are left out), and `tap` for the one-tap buttons. Whichever is paid
 * settles it; the same metadata goes on the subscription or the payment, so the webhook knows whose
 * it is. A card used for a package is kept on file, so a family adding hours later pays in one press
 * (founder, 2026-11-17).
 */
export async function createPlanPaySession({
  customerId,
  spec,
  userId,
  buyerId,
  receiptEmail,
  returnUrl,
  tap = false,
  expiresAt,
  trialDays,
}: {
  customerId: string;
  spec: StripePriceSpec;
  /** A first Pro plan starts with free days (PRO_TRIAL in offer.ts): nothing is charged today, the
   *  way to pay is kept, and the first payment is taken when the days are up. */
  trialDays?: number;
  /** When the page stops taking payment (Unix seconds): a package's sale ending within the day
   *  (src/lib/checkout/sale-window.ts). Stripe's own 24 hours otherwise. */
  expiresAt?: number;
  /** Who gets Stripe's receipt for a package (the buyer). Stripe sends it in live mode whatever the
   *  Dashboard's receipt setting, as the cohort seat's does. */
  receiptEmail?: string;
  /** The student who gets the plan or the hours. */
  userId: string;
  /** A parent paying for that student (packages only); the payment page is theirs to pay. */
  buyerId?: string;
  /** Where Stripe sends the buyer back to after a step that left the site (a bank's own check). */
  returnUrl: string;
  tap?: boolean;
}) {
  const price = await getCheckoutPrice(spec);
  const metadata = {
    ...AGREED,
    userId,
    planId: spec.planId,
    term: spec.term,
    ...(buyerId ? { buyerId } : {}),
  };
  const renews = spec.intervalMonths !== null;
  const trial = renews && trialDays ? trialDays : 0;
  const ways = (await payWays()).filter(
    (w) => (!renews || !NOT_FOR_RENEWING.has(w)) && (!trial || TRIAL_WAYS.has(w))
  );
  const shared = {
    customer: customerId,
    ui_mode: "elements" as const,
    return_url: returnUrl,
    allow_promotion_codes: true,
    line_items: [{ price: price.id, quantity: 1 }],
    metadata: {
      ...metadata,
      ...(tap ? { way: "tap" } : {}),
      // read back by the payment page (plan-pay.ts), which says $0 today
      ...(trial ? { trial: String(trial) } : {}),
    },
    ...expiry(expiresAt),
    ...(await offered(tap, ways, trial > 0)),
  };
  if (renews)
    return stripe.checkout.sessions.create({
      ...shared,
      mode: "subscription",
      subscription_data: trial
        ? { metadata: { ...metadata, ...TRIAL_RULE }, trial_period_days: trial }
        : { metadata },
    });
  return stripe.checkout.sessions.create({
    ...shared,
    mode: "payment",
    payment_method_options: { card: { setup_future_usage: "on_session" } },
    payment_intent_data: {
      ...(receiptEmail ? { receipt_email: receiptEmail } : {}),
      description: PLAN_NAMES[spec.planId],
      metadata: { ...AGREED, userId, planId: spec.planId, ...(buyerId ? { buyerId } : {}) },
    },
  });
}

/** The other ways to pay, beside the card and Link, in the order the payment page lists them. */
export const PAY_WAYS = ["us_bank_account", "klarna", "affirm", "cashapp", "amazon_pay"] as const;
export type PayWay = (typeof PAY_WAYS)[number];
/** Ways a renewing plan (Pro) is not paid with: Affirm takes one payment only (Stripe refuses it in a
 *  subscription), and a bank payment is for the Cohort and Private, which start when the money
 *  arrives (founder, 2026-12-28). */
const NOT_FOR_RENEWING = new Set<PayWay>(["affirm", "us_bank_account"]);
/** Ways listed beside the card for a plan that starts with free days. */
const TRIAL_WAYS = new Set<PayWay>(["cashapp"]);

let waysKept: { at: number; ways: PayWay[] } | null = null;
/**
 * Which of the other ways this Stripe account can take right now. A way counts when it is switched on
 * in the Dashboard's payment method settings, or when the account is approved for it (the bank is
 * approved but not switched on there). Naming a way the account cannot use makes Stripe refuse the
 * checkout (Affirm was "Ineligible" on the live account on 2026-11-14), so the page only shows these.
 * Kept for ten minutes. If Stripe cannot be asked, none is offered and the card still works.
 */
export async function payWays(): Promise<PayWay[]> {
  if (waysKept && Date.now() - waysKept.at < 600_000) return waysKept.ways;
  try {
    const [configs, account] = await Promise.all([
      stripe.paymentMethodConfigurations.list({ limit: 20 }),
      stripe.accounts.retrieveCurrent(),
    ]);
    const on = configs.data.find((c) => c.is_default && c.active) ?? configs.data[0];
    const approved = account.capabilities ?? {};
    const capability: Record<PayWay, keyof typeof approved> = {
      klarna: "klarna_payments",
      affirm: "affirm_payments",
      us_bank_account: "us_bank_account_ach_payments",
      cashapp: "cashapp_payments",
      amazon_pay: "amazon_pay_payments",
    };
    const ways = PAY_WAYS.filter(
      (w) => on?.[w]?.available === true || approved[capability[w]] === "active"
    );
    waysKept = { at: Date.now(), ways };
    return ways;
  } catch (e) {
    console.error("[stripe] could not read the ways to pay", e);
    return [];
  }
}

/** The Stripe customer already made for this Clerk user, found by its metadata. */
export async function findCustomer(userId: string): Promise<Stripe.Customer | null> {
  const existing = await stripe.customers.search({
    query: `metadata['userId']:'${userId}'`,
    limit: 1,
  });
  return existing.data[0] ?? null;
}

/**
 * Creates or retrieves a Stripe customer for the given Clerk user. The account's name goes on it,
 * so receipts and invoices are billed to a person, not only an email (billing test, 2026-12-17); an
 * existing customer with no name is given it.
 */
export async function getOrCreateCustomer(
  userId: string,
  email: string,
  found: Promise<Stripe.Customer | null> = findCustomer(userId),
  name?: string | null
) {
  const existing = await found;
  if (existing) {
    if (name && !existing.name)
      return stripe.customers.update(existing.id, { name }).catch(() => existing);
    return existing;
  }

  return stripe.customers.create({
    email,
    ...(name ? { name } : {}),
    metadata: { userId },
  });
}
