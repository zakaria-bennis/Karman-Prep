// ============================================================
// Stripe prices for the plan ladder (founder, 2026-11-08).
//
// Amounts come from src/lib/marketing/offer.ts, so a price change
// there is the only edit needed. Checkout finds each price by its
// lookup key when a family clicks, so there are no price ids in env.
// The prices themselves are created (test mode) by
// `node scripts/stripe/setup-test-products.mjs`, which reads this table.
// Free and School are never sold through Checkout.
// ============================================================

import {
  MARCH_PROGRAM,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  TUTOR_AFFILIATE_PLAN,
  formatPrice,
} from "@/lib/marketing/offer";
import {
  ONE_TIME_PLAN_IDS,
  SUBSCRIPTION_PLAN_IDS,
  type SubscriptionPlanId,
} from "@/lib/plans/catalog";

/** Plans sold through Stripe Checkout: the renewing ones (`mode: "subscription"`)
 *  and the one-payment ones (`mode: "payment"`). */
export const CHECKOUT_PLAN_IDS = [...SUBSCRIPTION_PLAN_IDS, ...ONE_TIME_PLAN_IDS] as const;
export type CheckoutPlanId = (typeof CHECKOUT_PLAN_IDS)[number];

/** Plans that offer a choice of term: Pro, by the month, for 3 months or for 12. */
export const TERM_PLAN_IDS = ["pro"] as const satisfies readonly SubscriptionPlanId[];

/** "month" bills every month, "quarter" every 3 months. "year" is one payment for 12 months that
 *  does not renew (PRO_TERMS in offer.ts). */
export const BILLING_TERMS = ["month", "quarter", "year"] as const;
export type BillingTerm = (typeof BILLING_TERMS)[number];

export interface StripePriceSpec {
  lookupKey: string;
  planId: CheckoutPlanId;
  /** The billing term, "once" for a one-time payment, or the cohort instalment plan's parts. */
  term: BillingTerm | "once" | "deposit" | "installment";
  /** The Stripe product name (one product per plan). */
  productName: string;
  /** Whole US dollars. */
  amount: number;
  /** Months one payment covers (1, 3 or 12), or null for a one-time payment. */
  intervalMonths: 1 | 3 | 12 | null;
  /** Weeks between payments, for the one price that is billed by the week (the cohort's
   *  instalment). `intervalMonths` is then null. */
  intervalWeeks?: number;
}

function privatePackage(id: "private-10" | "private-20") {
  const pkg = PRIVATE_PACKAGES.find((p) => p.id === id);
  if (!pkg) throw new Error(`offer.ts has no private package ${id}`);
  return pkg;
}

export const STRIPE_PRICES: readonly StripePriceSpec[] = [
  {
    lookupKey: "pro_monthly",
    planId: "pro",
    term: "month",
    productName: PRO_PLAN.name,
    amount: PRO_PLAN.monthly,
    intervalMonths: 1,
  },
  {
    lookupKey: "pro_3_months",
    planId: "pro",
    term: "quarter",
    productName: PRO_PLAN.name,
    amount: PRO_PLAN.threeMonths,
    intervalMonths: 3,
  },
  {
    lookupKey: "pro_12_months",
    planId: "pro",
    term: "year",
    productName: PRO_PLAN.name,
    amount: PRO_PLAN.year,
    intervalMonths: 12,
  },
  {
    lookupKey: "cohort",
    planId: "cohort",
    term: "once",
    productName: MARCH_PROGRAM.planName,
    amount: MARCH_PROGRAM.price,
    intervalMonths: null,
  },
  {
    lookupKey: "private_10",
    planId: "private-10",
    term: "once",
    productName: privatePackage("private-10").name,
    amount: privatePackage("private-10").price,
    intervalMonths: null,
  },
  {
    lookupKey: "private_20",
    planId: "private-20",
    term: "once",
    productName: privatePackage("private-20").name,
    amount: privatePackage("private-20").price,
    intervalMonths: null,
  },
  {
    lookupKey: "tutor_affiliate_monthly",
    planId: "tutor-affiliate",
    term: "month",
    productName: TUTOR_AFFILIATE_PLAN.name,
    amount: TUTOR_AFFILIATE_PLAN.monthly,
    intervalMonths: 1,
  },
  // The cohort's instalment plan: the deposit, then three payments two weeks apart
  // (see cohort-installments.ts). Listed after "cohort" so findStripePrice
  // still returns the $995 price for the cohort.
  {
    lookupKey: "cohort_deposit",
    planId: "cohort",
    term: "deposit",
    productName: MARCH_PROGRAM.planName,
    amount: MARCH_PROGRAM.depositAmount,
    intervalMonths: null,
  },
  {
    lookupKey: "cohort_installment",
    planId: "cohort",
    term: "installment",
    productName: MARCH_PROGRAM.planName,
    amount: MARCH_PROGRAM.installments.amount,
    intervalMonths: null,
    intervalWeeks: MARCH_PROGRAM.installments.everyWeeks,
  },
];

/** The instalment plan's two prices, by lookup key. */
export function cohortInstallmentSpecs(): {
  deposit: StripePriceSpec;
  installment: StripePriceSpec;
} {
  const deposit = STRIPE_PRICES.find((p) => p.lookupKey === "cohort_deposit");
  const installment = STRIPE_PRICES.find((p) => p.lookupKey === "cohort_installment");
  if (!deposit || !installment) throw new Error("The cohort instalment prices are missing");
  return { deposit, installment };
}

export function isSubscriptionPlan(planId: string): planId is SubscriptionPlanId {
  return (SUBSCRIPTION_PLAN_IDS as readonly string[]).includes(planId);
}

export function hasTermChoice(planId: string): boolean {
  return (TERM_PLAN_IDS as readonly string[]).includes(planId);
}

/**
 * The price a plan is sold at. Pro needs a term; every other
 * plan has a single price and ignores it. Returns null for a plan and
 * term that are not sold.
 */
export function findStripePrice(planId: string, term?: BillingTerm | null): StripePriceSpec | null {
  if (hasTermChoice(planId)) {
    if (!term) return null;
    return STRIPE_PRICES.find((p) => p.planId === planId && p.term === term) ?? null;
  }
  return STRIPE_PRICES.find((p) => p.planId === planId) ?? null;
}

/** How a term reads beside a plan's name. */
export const TERM_LABEL: Readonly<Record<BillingTerm, string>> = {
  month: "monthly",
  quarter: "every 3 months",
  year: "for 12 months",
};

export function isBillingTerm(term: unknown): term is BillingTerm {
  return (BILLING_TERMS as readonly unknown[]).includes(term);
}

/** "monthly", "every 3 months" or "for 12 months". A term nobody sells reads as monthly. */
export function termLabel(term: string | null | undefined): string {
  return TERM_LABEL[isBillingTerm(term) ? term : "month"];
}

/** "$99 a month", "$199 every 3 months", "$399 for 12 months", "$995". */
export function priceLabel(
  spec: Pick<StripePriceSpec, "amount" | "intervalMonths" | "intervalWeeks">
): string {
  const price = formatPrice(spec.amount);
  if (spec.intervalWeeks) return `${price} every ${spec.intervalWeeks} weeks`;
  if (spec.intervalMonths === 1) return `${price} a month`;
  if (spec.intervalMonths === 12) return `${price} for 12 months`;
  if (spec.intervalMonths) return `${price} every ${spec.intervalMonths} months`;
  return price;
}

/** What a renewing price is worth per month, for MRR. Zero for one-time prices. */
export function monthlyValue(spec: Pick<StripePriceSpec, "amount" | "intervalMonths">): number {
  return spec.intervalMonths ? spec.amount / spec.intervalMonths : 0;
}
