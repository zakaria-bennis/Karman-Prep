import { describe, expect, it } from "vitest";
import { PAY_NEEDS_APPROVAL, payStateOf, payTotals, rateSchema } from "./rules";

const rec = (payout_status: string | null, approved = false, held = false) => ({
  payout_status,
  pay_approved_at: approved ? "2026-12-02T10:00:00Z" : null,
  pay_held_at: held ? "2026-12-02T11:00:00Z" : null,
});

describe("payStateOf", () => {
  it("waits for approval by default", () => {
    expect(PAY_NEEDS_APPROVAL).toBe(true);
  });

  it("is ready once the status has gone out, and approved once the admin says so", () => {
    expect(payStateOf(rec("not_eligible"))).toBe("none");
    expect(payStateOf(rec(null))).toBe("none");
    expect(payStateOf(rec("pending"))).toBe("ready");
    expect(payStateOf(rec("pending", true))).toBe("approved");
  });

  it("keeps a held session held, approved or not", () => {
    expect(payStateOf(rec("pending", false, true))).toBe("held");
    expect(payStateOf(rec("pending", true, true))).toBe("held");
  });

  it("follows the money once the tutor has asked for it", () => {
    expect(payStateOf(rec("requested", true))).toBe("sending");
    expect(payStateOf(rec("approved", true))).toBe("sending");
    expect(payStateOf(rec("paid", true))).toBe("paid");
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
    expect(rateSchema.safeParse("35").success).toBe(false);
  });
});
