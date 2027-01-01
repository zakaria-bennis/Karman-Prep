import { describe, expect, it } from "vitest";
import { CHECKOUT_NOTICES } from "@/lib/checkout/notices";
import { ONE_TRIAL_RULE, PRO_PLAN, PRO_TRIAL, formatPrice } from "@/lib/marketing/offer";
import {
  ONE_TRIAL,
  PRO_WORDS,
  TRIAL_WORDS,
  chargeDay,
  chargeLine,
  payLine,
  renewDay,
  todayLine,
  trialSteps,
} from "./words";

const NOW = new Date("2026-12-20T18:00:00Z");

describe("the free-trial offer's words", () => {
  it("names the day of the first payment, the trial's length after today", () => {
    expect(PRO_TRIAL.days).toBe(3);
    expect(chargeDay(NOW, "America/Chicago")).toBe("December 23");
  });

  it("says nothing is paid today, then the amount, the day and how it ends", () => {
    const line = (t: "year" | "quarter" | "month") => chargeLine(t, NOW, "America/Chicago");
    expect(line("quarter")).toBe(
      `$0 today. Then ${formatPrice(PRO_PLAN.threeMonths)} every 3 months, starting December 23. Cancel any time.`
    );
    expect(line("month")).toContain(`${formatPrice(PRO_PLAN.monthly)} a month, starting`);
    expect(line("year")).toBe(
      `$0 today. Then ${formatPrice(PRO_PLAN.year)} once on December 23, for 12 months. It doesn't renew.`
    );
  });

  it("says on the payment page, in its first step, that a card has one free trial", () => {
    const [today] = trialSteps("month", NOW, "America/Chicago");
    expect(today.what).toContain("You pay $0.");
    expect(today.what).toContain(ONE_TRIAL_RULE);
    expect([ONE_TRIAL_RULE, ...Object.values(ONE_TRIAL)].join(" ")).not.toMatch(/[—–]|promise/i);
    // a trial can start with Cash App too: every line about an earlier one covers it
    for (const line of [...Object.values(ONE_TRIAL), CHECKOUT_NOTICES["trial-unpaid"]])
      expect(line).toMatch(/card or payment account already had a free trial/);
  });

  it("says what is paid today to a student who has had a plan before", () => {
    const price = formatPrice(PRO_PLAN.threeMonths);
    expect(payLine("quarter")).toBe(
      `${price} today, then ${price} every 3 months. Cancel any time.`
    );
    expect(payLine("year")).toContain("today, for 12 months. It doesn't renew.");
    const all = [...Object.values(PRO_WORDS), payLine("month"), payLine("quarter")].join(" ");
    expect(all).not.toMatch(/trial|free|\$0/i);
  });

  it("names the day it renews to a student whose tutor gives them Pro, and no free day", () => {
    const price = formatPrice(PRO_PLAN.threeMonths);
    expect(payLine("quarter", NOW)).toBe(
      `${price} today, then ${price} every 3 months, starting March 20. Cancel any time.`
    );
    const page = (["month", "quarter", "year"] as const).map((t) => todayLine(t, NOW));
    expect(page).toEqual([
      "You pay today. The plan renews on January 20, then every month.",
      "You pay today. The plan renews on March 20, then every 3 months.",
      "You pay once, today, for 12 months. It doesn't renew.",
    ]);
    // a month without the day: its last one, as Stripe counts
    expect(renewDay(1, new Date("2027-01-31T18:00:00Z"), "UTC")).toBe("February 28");
  });

  it("never mentions a card where the trial is offered", () => {
    const all = [
      ...Object.values(TRIAL_WORDS).flat(),
      ...(["year", "quarter", "month"] as const).map((t) => chargeLine(t, NOW)),
    ].join(" ");
    expect(all).not.toMatch(/card/i);
  });
});
