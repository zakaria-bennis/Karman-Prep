import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { schoolTimeToSay } from "./needs-dates";
import { stillCharges, type Renewing } from "./needs-renewals";

describe("a school's time on Today", () => {
  const say = (free_until: string, paid_at: string | null = null) =>
    schoolTimeToSay({ free_until, paid_at }, "2026-12-30");

  it("says nothing until a month before the end, then until its date moves", () => {
    expect(say("2027-01-30")).toBeNull();
    expect(say("2027-01-29")).toMatchObject({ state: "soon", late: false });
    expect(say("2027-01-06")).toMatchObject({ state: "soon", late: true });
    expect(say("2026-12-30")).toMatchObject({ state: "soon", late: true });
  });
  it("says it is over, free or paid", () => {
    expect(say("2026-12-29")).toMatchObject({ state: "over", late: true });
    expect(say("2026-12-01")?.detail).toMatch(/^Free license ended/);
    expect(say("2026-12-01", "2026-01-01T00:00:00Z")?.detail).toMatch(/^Paid license ended/);
  });
});

describe("a payment to move after a guarantee claim gave free Pro", () => {
  const free = {
    from: "2027-01-20T00:00:00Z",
    until: "2027-02-20T12:00:00Z",
    approved: "2026-12-29T00:00:00Z",
  };
  const sub = (more: Partial<Renewing> = {}): Renewing => ({
    status: "active",
    billing_term: "month",
    cancel_at_period_end: false,
    current_period_end: "2027-01-20T00:00:00Z",
    trial_end: null,
    created_at: "2026-10-20T00:00:00Z",
    ...more,
  });
  const before = Date.parse("2026-12-30T00:00:00Z");
  const after = Date.parse("2027-01-22T00:00:00Z");
  it("waits while Stripe would charge for the free time", () => {
    expect(stillCharges(sub(), free, before)).toBe(true);
  });
  it("is done once the payment was moved, also after that day", () => {
    const moved = sub({ status: "trialing", trial_end: "2027-02-20T00:00:00Z" });
    expect(stillCharges(moved, free, before)).toBe(false);
    expect(stillCharges(moved, free, after)).toBe(false);
  });
  it("stays when the day came and they were charged: a new month is not a moved payment", () => {
    const charged = sub({ current_period_end: "2027-02-20T00:00:00Z" });
    expect(stillCharges(charged, free, after)).toBe(true);
  });
  it("has nothing to move for a plan that ends, is one payment, or was bought later", () => {
    for (const s of [
      sub({ cancel_at_period_end: true }),
      sub({ status: "canceled" }),
      sub({ billing_term: "year" }),
      sub({ created_at: "2026-12-30T00:00:00Z" }),
    ])
      expect(stillCharges(s, free, before)).toBe(false);
  });
});
