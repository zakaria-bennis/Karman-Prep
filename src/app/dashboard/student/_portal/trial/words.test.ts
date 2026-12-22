import { describe, expect, it } from "vitest";
import { PRO_PLAN, PRO_TRIAL, formatPrice } from "@/lib/marketing/offer";
import { TRIAL_WORDS, chargeDay, chargeLine } from "./words";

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

  it("never mentions a card", () => {
    const all = [
      ...Object.values(TRIAL_WORDS).flat(),
      ...(["year", "quarter", "month"] as const).map((t) => chargeLine(t, NOW)),
    ].join(" ");
    expect(all).not.toMatch(/card/i);
  });
});
