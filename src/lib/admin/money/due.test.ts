// What the Due tab says is still to be charged. Made-up ids.
import { describe, expect, it } from "vitest";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { chargesAgain, installmentsDue } from "./due";
import type { RawPurchase } from "./ledger";

const [first] = NEXT_PROGRAMS;
const NOW = Date.parse(`${first.startDate}T12:00:00Z`) - 86_400_000;
const seat = (over: Partial<RawPurchase> = {}): RawPurchase => ({
  userId: "user_1",
  planId: "cohort",
  createdAt: new Date(NOW - 10 * 86_400_000).toISOString(),
  expiresAt: null,
  payment: "installments",
  programId: first.id,
  ...over,
});

describe("installmentsDue", () => {
  it("lists a seat's coming payments", () => {
    expect(installmentsDue([seat()], NOW)).toHaveLength(MARCH_PROGRAM.installments.count);
  });
  it("lists none for a seat that was refunded, or paid in full", () => {
    expect(installmentsDue([seat({ refundedCents: 9500 })], NOW)).toEqual([]);
    expect(installmentsDue([seat({ payment: "full" })], NOW)).toEqual([]);
  });
});

describe("chargesAgain", () => {
  const sub = {
    billing_term: "month",
    cancel_at_period_end: false,
    cancel_at: null as string | null,
    current_period_end: "2027-01-20T00:00:00Z",
  };
  it("is a plan that renews", () => {
    expect(chargesAgain(sub)).toBe(true);
    expect(chargesAgain({ ...sub, billing_term: "quarter" })).toBe(true);
    expect(chargesAgain({ ...sub, cancel_at: "2027-03-20T00:00:00Z" })).toBe(true);
  });
  it("is not a 12-month plan, nor a canceled one", () => {
    expect(chargesAgain({ ...sub, billing_term: "year" })).toBe(false);
    expect(chargesAgain({ ...sub, cancel_at_period_end: true })).toBe(false);
    expect(chargesAgain({ ...sub, cancel_at: sub.current_period_end })).toBe(false);
  });
});
