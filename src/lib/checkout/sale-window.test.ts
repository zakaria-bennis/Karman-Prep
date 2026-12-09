import { describe, expect, it } from "vitest";
import { packageOnSale, packageSaleEnds, pageExpiry, seatSaleEnds } from "./sale-window";

// The March 6, 2027 SAT: its sale ends at midnight Central as the day starts, 06:00 UTC (CST).
const SAT = "2027-03-06";
const ENDS = Date.parse("2027-03-06T06:00:00Z");
const hours = (n: number) => new Date(ENDS - n * 3_600_000);

describe("when a Private sale ends", () => {
  it("is midnight Central as the SAT day starts", () => {
    expect(packageSaleEnds(SAT)?.toISOString()).toBe("2027-03-06T06:00:00.000Z");
    expect(packageSaleEnds("2027-06-05")?.toISOString()).toBe("2027-06-05T05:00:00.000Z"); // CDT
    expect(packageSaleEnds(null)).toBeNull();
  });

  it("sells the day before until 23:30 Central, not on the test day or after", () => {
    expect(packageOnSale(SAT, new Date("2027-03-05T18:00:00Z"))).toBe(true); // Mar 5, noon CST
    expect(packageOnSale(SAT, new Date("2027-03-06T05:30:00Z"))).toBe(true); // Mar 5, 23:30 CST
    expect(packageOnSale(SAT, new Date("2027-03-06T06:30:00Z"))).toBe(false); // Mar 6, 00:30 CST
    expect(packageOnSale("2026-12-05", new Date("2026-12-08T18:00:00Z"))).toBe(false); // passed
  });

  it("still sells with no SAT date (the founder's call, not changed here)", () => {
    expect(packageOnSale(null, new Date("2027-03-06T06:30:00Z"))).toBe(true);
  });

  it("ends a cohort seat's sale at midnight Central after its close day", () => {
    expect(seatSaleEnds("2026-12-28").toISOString()).toBe("2026-12-29T06:00:00.000Z");
  });
});

describe("the payment page's expiry", () => {
  it("25 hours before the cutoff: opened, with Stripe's own 24 hours", () => {
    expect(pageExpiry(new Date(ENDS), hours(25))).toEqual({ open: true });
  });

  it("10 hours before: opened, and it expires at the cutoff", () => {
    expect(pageExpiry(new Date(ENDS), hours(10))).toEqual({ open: true, expiresAt: ENDS / 1000 });
  });

  it("20 minutes before: refused (Stripe needs 30 minutes at least)", () => {
    expect(pageExpiry(new Date(ENDS), new Date(ENDS - 20 * 60_000))).toEqual({ open: false });
  });

  it("just over 30 minutes before: opened, with an expiry Stripe accepts (a minute past the cutoff)", () => {
    const now = new Date(ENDS - 30.5 * 60_000);
    const r = pageExpiry(new Date(ENDS), now);
    expect(r.open).toBe(true);
    const at = (r as { expiresAt: number }).expiresAt * 1000;
    expect(at - now.getTime()).toBeGreaterThanOrEqual(31 * 60_000);
  });

  it("after the cutoff, or with no date at all", () => {
    expect(pageExpiry(new Date(ENDS), hours(-1))).toEqual({ open: false });
    expect(pageExpiry(null, hours(10))).toEqual({ open: true });
  });
});
