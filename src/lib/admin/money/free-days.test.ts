// Free days are not money: a plan counts from the day its first payment is due.
import { describe, expect, it } from "vitest";
import { periodsStarted } from "@/lib/admin/crm/money";
import type { CrmSubscription } from "@/lib/admin/crm/types";
import { cancellationsIn, firstPaidAt, mrrAt, subscriptionCharges, type RawSub } from "./ledger";

const at = (iso: string) => Date.parse(iso);
const tutor = (over: Partial<RawSub> = {}): RawSub => ({
  userId: "someone",
  planId: "tutor-affiliate",
  term: "month",
  status: "active",
  createdAt: "2026-12-01T10:00:00Z",
  trialEnd: "2026-12-15T10:00:00Z",
  canceledAt: null,
  ...over,
});
const NOW = at("2026-12-28T10:00:00Z");
const periods = (s: RawSub) =>
  periodsStarted({ ...s, billingTerm: s.term } as unknown as CrmSubscription, new Date(NOW));

describe("a plan with free days", () => {
  it("is no money while they run", () => {
    const s = tutor({ status: "trialing", trialEnd: "2027-01-05T10:00:00Z" });
    expect(subscriptionCharges(s, NOW)).toEqual([]);
    expect(mrrAt([s], NOW, NOW)).toBe(0);
    expect(firstPaidAt([s], []).size).toBe(0);
    expect(periods(s)).toBe(0);
  });

  it("is $199 from the day they end", () => {
    const s = tutor();
    expect(subscriptionCharges(s, NOW).map((c) => [c.at, c.amount])).toEqual([
      [at("2026-12-15T10:00:00Z"), 199],
    ]);
    expect(mrrAt([s], NOW, NOW)).toBe(199);
    expect(mrrAt([s], at("2026-12-10T10:00:00Z"), NOW)).toBe(0);
    expect(periods(s)).toBe(1);
  });

  it("never was money when it ended with them, or a few seconds after", () => {
    for (const canceledAt of ["2026-12-15T10:00:00Z", "2026-12-15T10:00:40Z"]) {
      const s = tutor({ status: "canceled", canceledAt });
      expect(subscriptionCharges(s, NOW)).toEqual([]);
      expect(firstPaidAt([s], []).size).toBe(0);
      expect(cancellationsIn([s], 0, NOW)).toEqual([]);
      expect(periods(s)).toBe(0);
    }
  });

  it("has no payment when the first one was refused", () => {
    expect(subscriptionCharges(tutor({ status: "past_due" }), NOW)).toEqual([]);
  });
});
