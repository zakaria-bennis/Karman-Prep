import { describe, expect, it } from "vitest";
import { hoursOffer, packageSaleEnds, pageExpiry, saleDatePassed } from "./sale-window";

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

  it("is midnight Central across both daylight-saving changes", () => {
    // fall back on Sunday Nov 1, 2026 at 2 am: its midnight is still CDT (05:00 UTC)
    expect(packageSaleEnds("2026-11-01")?.toISOString()).toBe("2026-11-01T05:00:00.000Z");
    expect(packageSaleEnds("2026-11-07")?.toISOString()).toBe("2026-11-07T06:00:00.000Z"); // CST
    // spring forward on Sunday Mar 14, 2027 at 2 am: its midnight is still CST (06:00 UTC)
    expect(packageSaleEnds("2027-03-14")?.toISOString()).toBe("2027-03-14T06:00:00.000Z");
    expect(packageSaleEnds("2027-03-20")?.toISOString()).toBe("2027-03-20T05:00:00.000Z"); // CDT
  });
});

describe("the payment page's expiry", () => {
  it("25 hours before the cutoff: opened, with Stripe's own 24 hours", () => {
    expect(pageExpiry(new Date(ENDS), hours(25))).toEqual({ open: true });
  });

  it("exactly 24 hours before: opened, with Stripe's own 24 hours (which end at the cutoff)", () => {
    expect(pageExpiry(new Date(ENDS), hours(24))).toEqual({ open: true });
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

  it("exactly 30 minutes before: opened, expiring 31 minutes on (a minute past the cutoff)", () => {
    const now = new Date(ENDS - 30 * 60_000);
    expect(pageExpiry(new Date(ENDS), now)).toEqual({
      open: true,
      expiresAt: (now.getTime() + 31 * 60_000) / 1000,
    });
  });

  it("in a daylight-saving week: 10 hours before the Nov 7, 2026 SAT, it expires at 06:00 UTC", () => {
    const ends = packageSaleEnds("2026-11-07")!; // the week after fall back
    expect(pageExpiry(ends, new Date(ends.getTime() - 10 * 3_600_000))).toEqual({
      open: true,
      expiresAt: Date.parse("2026-11-07T06:00:00Z") / 1000,
    });
  });

  it("after the cutoff, or with no date at all", () => {
    expect(pageExpiry(new Date(ENDS), hours(-1))).toEqual({ open: false });
    expect(pageExpiry(null, hours(10))).toEqual({ open: true });
  });
});

describe("whether the SAT a sale ended for has passed", () => {
  const ends = new Date(ENDS); // the Mar 6, 2027 SAT
  it("not in the last half hour before it, nor on the SAT day itself", () => {
    expect(saleDatePassed(ends, new Date("2027-03-06T05:45:00Z"))).toBe(false); // Mar 5, 23:45
    expect(saleDatePassed(ends, new Date("2027-03-06T06:30:00Z"))).toBe(false); // Mar 6, 00:30
    expect(saleDatePassed(ends, new Date("2027-03-07T05:30:00Z"))).toBe(false); // Mar 6, 23:30
  });
  it("from midnight Central as the next day starts; never with no SAT date", () => {
    expect(saleDatePassed(ends, new Date("2027-03-07T06:30:00Z"))).toBe(true); // Mar 7, 00:30
    expect(saleDatePassed(null, new Date("2030-01-01T00:00:00Z"))).toBe(false);
  });
});

describe("Private hours on the plan screens (student Plan, parent Account), for the Mar 6, 2027 SAT", () => {
  const ends = new Date("2027-03-06T06:00:00Z"); // midnight Central as the SAT day starts
  const at = (iso: string) => hoursOffer(false, ends, new Date(iso));

  it("offered until half an hour before the SAT day, with no SAT date, and never on the Cohort", () => {
    expect(at("2027-03-05T18:00:00Z")).toBe("open"); // Mar 5, noon
    expect(hoursOffer(false, null, new Date("2027-03-06T12:00:00Z"))).toBe("open");
    expect(hoursOffer(true, null, new Date("2027-03-01T12:00:00Z"))).toBe("cohort");
    expect(hoursOffer(null, null, new Date("2027-03-01T12:00:00Z"))).toBe("closed"); // not read
  });

  it("hidden with no line in the last half hour and on the SAT day itself (the date has not passed)", () => {
    expect(at("2027-03-06T05:40:00Z")).toBe("closed"); // Mar 5, 23:40
    expect(at("2027-03-06T18:00:00Z")).toBe("closed"); // Mar 6, noon
  });

  it("the line asking for the next SAT date from the day after; nothing when the date is unreadable", () => {
    expect(at("2027-03-07T06:30:00Z")).toBe("sat-date"); // Mar 7, 00:30
    expect(hoursOffer(false, undefined, new Date("2027-03-01T12:00:00Z"))).toBe("closed");
  });
});
