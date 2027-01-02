import { describe, expect, it } from "vitest";
import { CHECKOUT_NOTICES } from "@/lib/checkout/notices";
import { PRO_PLAN, PRO_TRIAL, formatPrice, oneTrialRule } from "@/lib/marketing/offer";
import {
  ONE_TRIAL,
  PRO_WORDS,
  TRIAL_WORDS,
  afterLine,
  chargeDay,
  chargeLine,
  payLine,
  renewLine,
  startedLine,
  trialStepMarks,
  trialSteps,
} from "./words";
import { sayDays } from "@/lib/dates/reader-day";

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
    // with the sum a card that had its trial pays today (2027-01-01: a parent read $0 and paid $399)
    const rule = oneTrialRule(PRO_PLAN.name, formatPrice(PRO_PLAN.monthly));
    expect(rule).toContain(formatPrice(PRO_PLAN.monthly));
    expect(today.what).toContain(rule);
    expect([rule, ...Object.values(ONE_TRIAL)].join(" ")).not.toMatch(/[—–]|promise/i);
    // a trial can start with Cash App too: every line about an earlier one covers it
    for (const line of [...Object.values(ONE_TRIAL), CHECKOUT_NOTICES["trial-unpaid"]])
      expect(line).toMatch(/card or payment account already had a free trial/);
  });

  it("leaves the payment page's days for the browser, which says the portal's own day", () => {
    const late = new Date("2027-01-01T03:00:00Z"); // still December 31 in Chicago
    const when = trialStepMarks("quarter", late, "{first}").at(-1)!.when;
    for (const zone of ["America/Chicago", "UTC", "Asia/Tokyo"])
      expect(sayDays(when, zone)).toBe(chargeDay(late, zone));
    expect(sayDays(startedLine("year", late), "UTC")).toContain("Your one payment is {first} on");
  });

  it("says before paying that the plan renews, how often, for how much and how to stop", () => {
    const step = (t: "year" | "quarter" | "month") =>
      trialSteps(t, NOW, "America/Chicago").at(-1)!.what;
    expect(step("quarter")).toBe(
      "Your first payment, $199. Then $199 every 3 months until you cancel. Cancel before this day and you pay nothing."
    );
    expect(step("month")).toContain("Then $99 every month until you cancel.");
    expect(step("year")).toContain(
      "Your one payment, $399 for 12 months. It doesn't renew. Cancel before"
    );
    expect(renewLine("quarter")).toBe(
      "Renews every 3 months for {amount} until you cancel. Cancel any time in your account, under Plan."
    );
    expect(renewLine("month", { byLink: true })).toContain("from the link in our emails");
    expect(afterLine("quarter", "January 4")).toBe(
      "Then $199 on January 4, and every 3 months until you cancel."
    );
    expect(afterLine("month", null)).toBe("Then $99 every month until you cancel.");
    expect(afterLine("year", "January 4")).toBe("Then $399 once on January 4. It doesn't renew.");
    expect(renewLine("year")).toBe("One payment for 12 months. It doesn't renew.");
    expect(renewLine("year", { free: true })).toContain(
      "Cancel in the free days in your account, under Plan."
    );
  });

  it("beside a Cohort seat that waits to open, a plan that renews goes on until then, not until canceled", () => {
    const said = [
      renewLine("quarter", { seat: true }),
      afterLine("month", "January 4", true),
      ...trialSteps("quarter", NOW, "America/Chicago", true).map((s) => s.what),
    ].join(" ");
    expect(said.match(/unless the Cohort opens first/g)).toHaveLength(3);
    // Stripe takes that last payment for the days left only
    expect(said).toContain("Then up to $99 on January 4");
    expect(said).toContain("Your first payment, up to $199.");
    expect(startedLine("quarter", NOW, true)).toContain("up to {first}");
    expect(afterLine("year", "January 4", true)).toContain("Then $399 once");
    expect(said).not.toContain("until you cancel");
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

  it("never mentions a card where the trial is offered", () => {
    const all = [
      ...Object.values(TRIAL_WORDS).flat(),
      ...(["year", "quarter", "month"] as const).map((t) => chargeLine(t, NOW)),
    ].join(" ");
    expect(all).not.toMatch(/card/i);
  });
});
