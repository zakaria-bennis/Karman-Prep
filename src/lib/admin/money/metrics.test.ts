import { NEXT_PROGRAMS, NOT_RUNNING } from "@/lib/marketing/offer";
import { describe, expect, it } from "vitest";
import { FIRST_COHORT, MARCH_PROGRAM, PRO_PLAN, TUTOR_AFFILIATE_PLAN } from "@/lib/marketing/offer";
import { isRenewingPlan, monthlyValue, paymentFor, planBreakdown, renewingMrr } from "./economics";
import {
  installmentDates,
  ledger,
  monthlyChurn,
  mrrAt,
  purchaseCharges,
  subscriptionCharges,
  type RawPurchase,
  type RawSub,
} from "./ledger";
import { buildPeriod, cohortPayments, paidRowCount, retention, type RevenueInput } from "./metrics";
import { sampleInput } from "./fixture";
import { addMonths, bucketIndex, buildBuckets, monthKey, zonedMidnight } from "./time";

const NOW = Date.parse("2026-11-12T18:00:00Z");
const DAY = 86_400_000;

function sub(over: Partial<RawSub>): RawSub {
  return {
    userId: "u1",
    planId: "pro",
    term: "month",
    status: "active",
    createdAt: "2026-09-01T15:00:00Z",
    canceledAt: null,
    ...over,
  };
}

function input(over: Partial<RevenueInput>): RevenueInput {
  return {
    subs: [],
    purchases: [],
    refunds: [],
    bookings: [],
    schools: [],
    freeStudents: 0,
    sponsoredStudents: 0,
    snapshots: [],
    ...over,
  };
}

describe("the schools' line", () => {
  const note = (...until: string[]) => {
    const schools = until.map((day) => ({ name: "School", until: day, seats: 1 }));
    const { plans } = buildPeriod(input({ schools }), "30d", NOW);
    return plans.find((p) => p.id === "schools")?.note;
  };
  it("names the next day to come, and says ended when there is none", () => {
    expect(note("2026-06-30", "2027-08-31", "2027-06-30")).toBe(
      "3 schools, the next one ends Jun 30, 2027"
    );
    expect(note("2026-11-12")).toContain("the next one ends");
    expect(note("2026-05-31", "2026-06-30")).toBe("2 schools, the last one ended Jun 30, 2026");
  });
});

describe("MRR from mixed billing intervals", () => {
  it("counts a 3-month plan at a third of its price a month", () => {
    const subs = [
      sub({ userId: "a", planId: "pro", term: "month" }),
      sub({ userId: "b", planId: "pro", term: "quarter" }),
      sub({ userId: "c", planId: "tutor-affiliate", term: "month" }),
    ];
    const expected = Math.round(
      PRO_PLAN.monthly + PRO_PLAN.threeMonths / 3 + TUTOR_AFFILIATE_PLAN.monthly
    );
    expect(mrrAt(subs, NOW, NOW)).toBe(expected);
  });

  it("counts the 12-month plan at a twelfth of its one payment a month", () => {
    expect(paymentFor("pro", "year")).toBe(PRO_PLAN.year);
    expect(monthlyValue("pro", "year")).toBe(PRO_PLAN.year / 12);
    expect(paymentFor("pro", "quarter")).toBe(PRO_PLAN.threeMonths);
    expect(monthlyValue("pro", "month")).toBe(PRO_PLAN.monthly);
    expect(mrrAt([sub({ term: "year" })], NOW, NOW)).toBe(Math.round(PRO_PLAN.year / 12));
    // the tutor plan is monthly only, whatever term its row names
    expect(paymentFor("tutor-affiliate", "year")).toBe(TUTOR_AFFILIATE_PLAN.monthly);
  });

  it("names each term in a plan's breakdown", () => {
    const rows = planBreakdown(
      [
        { plan_id: "pro", billing_term: "year" },
        { plan_id: "pro", billing_term: "quarter" },
        { plan_id: "pro", billing_term: "month" },
      ],
      [],
      []
    );
    const pro = rows.find((r) => r.tier === "pro");
    expect(pro?.unitsLabel).toBe(
      `1 monthly × $${PRO_PLAN.monthly}, 1 every 3 months × $${PRO_PLAN.threeMonths}, 1 for 12 months × $${PRO_PLAN.year}`
    );
    expect(pro?.revenue).toBe(
      Math.round(PRO_PLAN.year / 12 + PRO_PLAN.threeMonths / 3 + PRO_PLAN.monthly)
    );
  });

  it("treats a Practice subscription from before 2026-12-20 as an unknown plan", () => {
    const old = sub({ planId: "practice" });
    expect(mrrAt([old], NOW, NOW)).toBe(0);
    expect(subscriptionCharges(old, NOW)).toEqual([]);
    expect(isRenewingPlan("practice")).toBe(false);
    expect(renewingMrr([{ plan_id: "practice", billing_term: "quarter" }])).toBe(0);
    expect(planBreakdown([{ plan_id: "practice", billing_term: "month" }], [], [])).toEqual(
      planBreakdown([], [], [])
    );
    expect(() => buildPeriod(input({ subs: [old] }), "30d", NOW)).not.toThrow();
  });

  it("drops past-due subscriptions from today's MRR but keeps them in history", () => {
    const subs = [sub({ status: "past_due" })];
    expect(mrrAt(subs, NOW, NOW)).toBe(0);
    expect(mrrAt(subs, Date.parse("2026-10-01T00:00:00Z"), NOW)).toBe(PRO_PLAN.monthly);
  });

  it("ignores subscriptions that were never paid", () => {
    expect(mrrAt([sub({ status: "incomplete" })], NOW, NOW)).toBe(0);
    expect(subscriptionCharges(sub({ status: "incomplete" }), NOW)).toEqual([]);
  });
});

describe("charges rebuilt from subscriptions", () => {
  it("charges a monthly plan at the start and every month until now", () => {
    const charges = subscriptionCharges(sub({ createdAt: "2026-09-01T15:00:00Z" }), NOW);
    expect(charges.map((c) => new Date(c.at).toISOString().slice(0, 10))).toEqual([
      "2026-09-01",
      "2026-10-01",
      "2026-11-01",
    ]);
    expect(charges.every((c) => c.amount === PRO_PLAN.monthly)).toBe(true);
  });

  it("charges the 12-month plan once, and never again", () => {
    const year = subscriptionCharges(sub({ term: "year", createdAt: "2025-06-01T15:00:00Z" }), NOW);
    expect(year).toHaveLength(1);
    expect(year[0].amount).toBe(PRO_PLAN.year);
  });

  it("charges a 3-month plan once per quarter, and stops at the cancel date", () => {
    const quarterly = subscriptionCharges(
      sub({ planId: "pro", term: "quarter", createdAt: "2026-03-10T15:00:00Z" }),
      NOW
    );
    expect(quarterly).toHaveLength(3); // Mar, Jun, Sep
    expect(quarterly[0].amount).toBe(PRO_PLAN.threeMonths);
    const canceled = subscriptionCharges(
      sub({
        createdAt: "2026-06-05T15:00:00Z",
        status: "canceled",
        canceledAt: "2026-08-05T15:00:00Z",
      }),
      NOW
    );
    expect(canceled).toHaveLength(2); // Jun 5, Jul 5; Aug 5 is the cancel instant
  });

  it("leaves out the failed renewal of a past-due subscription", () => {
    expect(subscriptionCharges(sub({ status: "past_due" }), NOW)).toHaveLength(2);
  });
});

describe("cohort deposits vs paid in full vs instalments", () => {
  const seat = (
    payment: RawPurchase["payment"],
    createdAt = "2026-11-01T15:00:00Z"
  ): RawPurchase => ({
    userId: `seat-${payment}`,
    planId: "cohort",
    createdAt,
    expiresAt: null,
    payment,
  });

  it("charges the deposit now and the payments from the cohort's start", () => {
    const charges = purchaseCharges(seat("installments"), NOW);
    expect(charges).toEqual([
      expect.objectContaining({ amount: MARCH_PROGRAM.depositAmount, kind: "deposit" }),
    ]);
    const dates = installmentDates(Date.parse("2026-11-01T15:00:00Z"));
    expect(dates.map((d) => new Date(d).toISOString().slice(0, 10))).toEqual([
      FIRST_COHORT.startDate,
      "2027-03-15",
      "2027-03-29",
    ]);
    // Once all three are due, the seat has paid the full price.
    const later = purchaseCharges(seat("installments"), Date.parse("2027-06-01T00:00:00Z"));
    expect(later.reduce((s, c) => s + c.amount, 0)).toBe(MARCH_PROGRAM.price);
  });
  it("starts a seat bought after the first registration closed when the next cohort starts", () => {
    const [first] = installmentDates(Date.parse("2027-02-25T15:00:00Z"));
    expect(new Date(first).toISOString().slice(0, 10)).toBe(NEXT_PROGRAMS[1].startDate);
  });

  it("dates a seat by its own class, and expects nothing more for one that does not run", () => {
    const bought = Date.parse("2026-11-01T15:00:00Z");
    const [first] = installmentDates(bought, NEXT_PROGRAMS[1].id);
    expect(new Date(first).toISOString().slice(0, 10)).toBe(NEXT_PROGRAMS[1].startDate);
    expect(installmentDates(bought, NOT_RUNNING[0])).toEqual([]);
  });

  it("charges a full seat once, and marks a seat with no recorded option as booked", () => {
    expect(purchaseCharges(seat("full"), NOW)).toEqual([
      expect.objectContaining({ amount: MARCH_PROGRAM.price, kind: "one_time" }),
    ]);
    expect(purchaseCharges(seat(null), NOW)[0].kind).toBe("booked");
  });

  it("splits seats and counts what is collected and still to come", () => {
    const summary = cohortPayments(
      [seat("full"), seat("installments"), seat("installments"), seat(null)],
      NOW
    );
    expect(summary).toMatchObject({
      seats: 4,
      paidInFull: 1,
      onInstallments: 2,
      notRecorded: 1,
      notRecordedValue: MARCH_PROGRAM.price,
      installmentProgress: [2, 0, 0, 0],
      collected: MARCH_PROGRAM.price + 2 * MARCH_PROGRAM.depositAmount,
      scheduled: 2 * MARCH_PROGRAM.installments.count * MARCH_PROGRAM.installments.amount,
    });
    expect(summary.upcoming[0]).toMatchObject({
      count: 2,
      amount: 2 * MARCH_PROGRAM.installments.amount,
    });
  });
});

describe("month bucketing in America/Chicago", () => {
  it("puts 11 pm on Oct 31 in Austin in October, though it is November in UTC", () => {
    const late = Date.parse("2026-11-01T04:30:00Z"); // 11:30 pm CDT on Oct 31
    expect(monthKey(late)).toBe("2026-10");
    const buckets = buildBuckets("month", 12, NOW);
    expect(buckets[bucketIndex(buckets, late)].key).toBe("2026-10");
  });

  it("starts months at Austin midnight on both sides of the DST change", () => {
    expect(new Date(zonedMidnight(2026, 11, 1)).toISOString()).toBe("2026-11-01T05:00:00.000Z"); // CDT
    expect(new Date(zonedMidnight(2026, 12, 1)).toISOString()).toBe("2026-12-01T06:00:00.000Z"); // CST
  });

  it("builds 12 contiguous months ending with the current one", () => {
    const buckets = buildBuckets("month", 12, NOW);
    expect(buckets).toHaveLength(12);
    expect(buckets[0].key).toBe("2025-12");
    expect(buckets[11].key).toBe("2026-11");
    for (let i = 1; i < buckets.length; i++) expect(buckets[i].start).toBe(buckets[i - 1].end);
  });

  it("starts weeks on Monday", () => {
    const weeks = buildBuckets("week", 13, NOW);
    expect(weeks[12].key).toBe("2026-11-09");
    expect(weeks[12].label).toBe("Week of Nov 9");
  });

  it("clamps month addition to the end of a short month", () => {
    expect(new Date(addMonths(Date.parse("2026-01-31T12:00:00Z"), 1)).toISOString()).toBe(
      "2026-02-28T12:00:00.000Z"
    );
  });
});

describe("period view", () => {
  it("adds up charges less refunds, and churn over those live at the start", () => {
    const data = input({
      subs: [
        sub({ userId: "a", createdAt: "2026-09-01T15:00:00Z" }),
        sub({
          userId: "b",
          createdAt: "2026-09-01T15:00:00Z",
          status: "canceled",
          canceledAt: "2026-11-03T15:00:00Z",
        }),
      ],
      refunds: [{ amountCents: 1950, issuedAt: "2026-11-05T15:00:00Z", reason: null }],
    });
    const view = buildPeriod(data, "30d", NOW);
    // The window runs from Oct 14 (Austin) to now: both renewed on Nov 1, nothing else.
    expect(view.gross).toBe(2 * PRO_PLAN.monthly);
    expect(view.kpis.net.value).toBe(2 * PRO_PLAN.monthly - 20);
    expect(view.refunds.count).toBe(1);
    expect(view.kpis.mrr.value).toBe(PRO_PLAN.monthly);
    expect(view.kpis.mrr.prior).toBe(2 * PRO_PLAN.monthly);
    // Exposure: a lived the whole window, b until Nov 3; one cancellation over that.
    const from = zonedMidnight(2026, 10, 14);
    const months = (NOW - from + (Date.parse("2026-11-03T15:00:00Z") - from)) / (30 * DAY);
    expect(view.kpis.churn.value).toBeCloseTo(1 / months, 5);
    expect(view.buckets.reduce((s, b) => s + b.churned, 0)).toBe(1);
    expect(monthlyChurn(data.subs, NOW + DAY, NOW + 2 * DAY)).toBe(0);
    expect(monthlyChurn([], from, NOW)).toBeNull();
  });

  it("lists the plan ladder in the founder's order with prices from offer.ts", () => {
    const view = buildPeriod(input({ freeStudents: 7 }), "12m", NOW);
    expect(view.plans.map((p) => p.id)).toEqual([
      "free",
      "pro",
      "cohort",
      "private-10",
      "private-20",
      "tutor-affiliate",
      "schools",
    ]);
    expect(view.plans[0].customers).toBe(7);
    expect(view.plans[1].price).toBe(
      `$${PRO_PLAN.monthly} a month, $${PRO_PLAN.threeMonths} every 3 months or $${PRO_PLAN.year} for 12 months`
    );
  });
});

describe("retention and sample data", () => {
  it("groups subscribers by their Austin sign-up month", () => {
    const rows = retention(
      [
        sub({ createdAt: "2026-07-01T03:00:00Z" }),
        sub({
          createdAt: "2026-07-15T12:00:00Z",
          status: "canceled",
          canceledAt: "2026-08-20T12:00:00Z",
        }),
      ],
      NOW
    );
    expect(rows.map((r) => r.month)).toEqual(["2026-07", "2026-06"]);
    expect(rows[0]).toEqual({ month: "2026-07", size: 1, counts: [1, 0, 0, null] });
  });

  it("makes the same sample for the same day, with enough rows to draw every chart", () => {
    const a = sampleInput(NOW);
    expect(sampleInput(NOW)).toEqual(a);
    expect(paidRowCount(a)).toBeGreaterThan(60);
    const all = ledger(a.subs, a.purchases, NOW);
    expect(all.every((c) => c.at <= NOW)).toBe(true);
  });
});
