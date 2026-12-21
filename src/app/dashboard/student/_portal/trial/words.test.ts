import { describe, expect, it } from "vitest";
import { PRO_LAUNCH, PRO_PLAN, PRO_TRIAL, formatPrice } from "@/lib/marketing/offer";
import { TRIAL_WORDS, chargeDay, chargeLine, termRows } from "./words";

const NOW = new Date("2026-12-20T18:00:00Z");

describe("the free-trial offer's words", () => {
  it("lists 12 months, 3 months and monthly, each by the month, from offer.ts", () => {
    const rows = termRows(NOW);
    expect(rows.map((r) => r.term)).toEqual(["year", "quarter", "month"]);
    expect(rows.map((r) => r.perMonth)).toEqual(
      [PRO_PLAN.year / 12, PRO_PLAN.threeMonths / 3, PRO_PLAN.monthly].map((n) =>
        formatPrice(Math.round(n))
      )
    );
    expect(rows[1].href).toBe("/checkout/start?plan=pro&term=quarter");
    expect(rows[2].tag).toBeUndefined();
  });

  it("crosses out the regular price only while the launch price is on", () => {
    expect(termRows(NOW)[1].was).toBe(formatPrice(PRO_LAUNCH.regularPrice));
    expect(termRows(NOW).filter((r) => r.was)).toHaveLength(1);
    expect(termRows(new Date("2027-03-08T18:00:00Z"))[1].was).toBeUndefined();
  });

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
