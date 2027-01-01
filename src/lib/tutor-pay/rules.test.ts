import { describe, expect, it } from "vitest";
import { payStateOf, payTotals, rateSchema } from "./rules";

const rec = (
  payout_status: string | null,
  approved = false,
  held = false,
  status = "completed"
) => ({
  status,
  payout_status,
  pay_approved_at: approved ? "2026-12-02T10:00:00Z" : null,
  pay_held_at: held ? "2026-12-02T11:00:00Z" : null,
});

describe("payStateOf", () => {
  it("is ready once the status has gone out, and approved once the admin says so", () => {
    expect(payStateOf(rec("not_eligible"), true)).toBe("none");
    expect(payStateOf(rec(null), true)).toBe("none");
    expect(payStateOf(rec("pending"), true)).toBe("ready");
    expect(payStateOf(rec("pending", true), true)).toBe("approved");
  });

  it("keeps a held session held, approved or not", () => {
    expect(payStateOf(rec("pending", false, true), true)).toBe("held");
    expect(payStateOf(rec("pending", true, true), true)).toBe("held");
  });

  it("follows the money once the tutor has asked for it", () => {
    expect(payStateOf(rec("requested", true), true)).toBe("sending");
    expect(payStateOf(rec("approved", true), true)).toBe("sending");
    expect(payStateOf(rec("paid", true), true)).toBe("paid");
  });

  it("a canceled session has no pay to ask for, a missed one has, and what was paid stays paid", () => {
    expect(payStateOf(rec("pending", false, false, "cancelled"), true)).toBe("none");
    expect(payStateOf(rec("pending", true, false, "cancelled"), false)).toBe("none");
    expect(payStateOf(rec("pending", true, false, "no_show"), true)).toBe("approved");
    expect(payStateOf(rec("paid", true, false, "cancelled"), true)).toBe("paid");
  });

  it("with approval off, a status makes pay payable at once, but a hold still holds", () => {
    expect(payStateOf(rec("pending"), false)).toBe("approved");
    expect(payStateOf(rec("pending", false, true), false)).toBe("held");
  });
});

describe("payTotals", () => {
  it("adds each state to the cent and counts what waits on the admin", () => {
    const t = payTotals([
      { state: "ready", amount: 35 },
      { state: "ready", amount: 17.5 },
      { state: "approved", amount: 70 },
      { state: "held", amount: 35 },
      { state: "paid", amount: 105.25 },
      { state: "none", amount: 35 },
      { state: "sending", amount: null },
    ]);
    expect(t).toEqual({
      ready: 52.5,
      approved: 70,
      held: 35,
      sending: 0,
      paid: 105.25,
      waiting: 2,
    });
  });
});

describe("rateSchema", () => {
  it("takes dollars and cents up to 500", () => {
    expect(rateSchema.safeParse(35).success).toBe(true);
    expect(rateSchema.safeParse(42.5).success).toBe(true);
    expect(rateSchema.safeParse(0).success).toBe(true);
    expect(rateSchema.safeParse(-1).success).toBe(false);
    expect(rateSchema.safeParse(501).success).toBe(false);
    expect(rateSchema.safeParse(35.555).success).toBe(false);
    expect(rateSchema.safeParse(10.005).success).toBe(false);
    for (let cents = 0; cents <= 50_000; cents++)
      expect(rateSchema.safeParse(cents / 100).success, `$${cents / 100}`).toBe(true);
    expect(rateSchema.safeParse("35").success).toBe(false);
  });
});
