import { describe, expect, it } from "vitest";
import {
  MARCH_PROGRAM,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  PRO_TERMS,
  TUTOR_AFFILIATE_PLAN,
} from "@/lib/marketing/offer";
import {
  BILLING_TERMS,
  STRIPE_PRICES,
  findStripePrice,
  isBillingTerm,
  monthlyValue,
  priceLabel,
  termLabel,
} from "./prices";

describe("STRIPE_PRICES", () => {
  it("matches the founder's plan table (2026-12-20: Pro on three terms, Practice not sold)", () => {
    expect(
      STRIPE_PRICES.map((p) => [p.lookupKey, p.planId, p.term, p.amount, p.intervalMonths])
    ).toEqual([
      ["pro_monthly", "pro", "month", 99, 1],
      ["pro_3_months", "pro", "quarter", 199, 3],
      ["pro_12_months", "pro", "year", 399, 12],
      ["cohort", "cohort", "once", 995, null],
      ["private_10", "private-10", "once", 1495, null],
      ["private_20", "private-20", "once", 2495, null],
      ["tutor_affiliate_monthly", "tutor-affiliate", "month", 199, 1],
      ["cohort_deposit", "cohort", "deposit", 95, null],
      ["cohort_installment", "cohort", "installment", 300, null],
    ]);
  });

  it("reads every amount from offer.ts", () => {
    const amount = (key: string) => STRIPE_PRICES.find((p) => p.lookupKey === key)?.amount;
    expect(amount("pro_monthly")).toBe(PRO_PLAN.monthly);
    expect(amount("pro_3_months")).toBe(PRO_PLAN.threeMonths);
    expect(amount("pro_12_months")).toBe(PRO_PLAN.year);
    expect(amount("cohort")).toBe(MARCH_PROGRAM.price);
    expect(amount("private_10")).toBe(PRIVATE_PACKAGES.find((p) => p.id === "private-10")?.price);
    expect(amount("private_20")).toBe(PRIVATE_PACKAGES.find((p) => p.id === "private-20")?.price);
    expect(amount("tutor_affiliate_monthly")).toBe(TUTOR_AFFILIATE_PLAN.monthly);
  });

  it("has unique lookup keys", () => {
    const keys = STRIPE_PRICES.map((p) => p.lookupKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("findStripePrice", () => {
  it("picks the term for Pro", () => {
    expect(findStripePrice("pro", "month")?.lookupKey).toBe("pro_monthly");
    expect(findStripePrice("pro", "quarter")?.lookupKey).toBe("pro_3_months");
    expect(findStripePrice("pro", "year")?.lookupKey).toBe("pro_12_months");
  });

  it("has a price for every term Pro is offered on", () => {
    expect([...BILLING_TERMS].sort()).toEqual(PRO_TERMS.map((t) => t.term).sort());
    for (const t of PRO_TERMS) {
      expect(findStripePrice("pro", t.term)).toMatchObject({
        amount: t.price,
        intervalMonths: t.months,
      });
    }
  });

  it("needs a term for Pro", () => {
    expect(findStripePrice("pro")).toBeNull();
    expect(findStripePrice("pro", null)).toBeNull();
  });

  it("sells no Practice plan on any term", () => {
    for (const term of BILLING_TERMS) expect(findStripePrice("practice", term)).toBeNull();
    expect(STRIPE_PRICES.some((p) => p.lookupKey.startsWith("practice"))).toBe(false);
  });

  it("ignores the term for plans with one price", () => {
    expect(findStripePrice("cohort", "quarter")?.lookupKey).toBe("cohort");
    expect(findStripePrice("tutor-affiliate", "quarter")?.lookupKey).toBe(
      "tutor_affiliate_monthly"
    );
    expect(findStripePrice("private-20")?.lookupKey).toBe("private_20");
  });

  it.each(["free", "school", "group", "elite"])("sells nothing for %s", (planId) => {
    expect(findStripePrice(planId, "month")).toBeNull();
  });
});

describe("labels", () => {
  it("says how often a family pays", () => {
    expect(priceLabel({ amount: 99, intervalMonths: 1 })).toBe("$99 a month");
    expect(priceLabel({ amount: 199, intervalMonths: 3 })).toBe("$199 every 3 months");
    // the 12-month plan is one payment that does not renew, so never "every 12 months"
    expect(priceLabel({ amount: 399, intervalMonths: 12 })).toBe("$399 for 12 months");
    expect(priceLabel({ amount: 1495, intervalMonths: null })).toBe("$1,495");
    expect(priceLabel({ amount: 300, intervalMonths: null, intervalWeeks: 2 })).toBe(
      "$300 every 2 weeks"
    );
  });

  it("names each term beside a plan, and reads an unknown term as monthly", () => {
    expect(termLabel("month")).toBe("monthly");
    expect(termLabel("quarter")).toBe("every 3 months");
    expect(termLabel("year")).toBe("for 12 months");
    expect(termLabel("installments")).toBe("monthly");
    expect(termLabel(null)).toBe("monthly");
    expect(isBillingTerm("year")).toBe(true);
    expect(isBillingTerm("once")).toBe(false);
  });

  it("counts a 3-month price as a third per month, and 12 months as a twelfth", () => {
    expect(monthlyValue({ amount: 199, intervalMonths: 3 })).toBeCloseTo(66.33, 2);
    expect(monthlyValue({ amount: PRO_PLAN.year, intervalMonths: 12 })).toBe(PRO_PLAN.year / 12);
    expect(monthlyValue({ amount: 995, intervalMonths: null })).toBe(0);
  });
});
