import { describe, expect, it } from "vitest";
import {
  bankFailureRule,
  endOfDayEverywhere,
  installmentRule,
  refundRule,
  schoolSeatEndsAt,
  installmentsEnd,
} from "./rules";

describe("a refund", () => {
  it("takes back what a full refund paid for", () => {
    expect(refundRule({ paidFor: "subscription", amount: 6900, refunded: 6900 })).toBe(
      "end-subscription"
    );
    expect(refundRule({ paidFor: "package", amount: 249500, refunded: 249500 })).toBe(
      "remove-grant"
    );
    expect(refundRule({ paidFor: "cohort", amount: 99500, refunded: 99500 })).toBe("remove-grant");
    expect(refundRule({ paidFor: "cohort-deposit", amount: 9500, refunded: 9500 })).toBe(
      "remove-grant-and-stop-installments"
    );
  });

  it("keeps the plan on a partial refund, such as the guarantee's half back", () => {
    for (const paidFor of ["subscription", "package", "cohort", "cohort-deposit"] as const)
      expect(refundRule({ paidFor, amount: 249500, refunded: 124750 })).toBe("keep");
  });

  it("keeps the cohort when one installment is refunded: the founder decides", () => {
    expect(refundRule({ paidFor: "cohort-installment", amount: 30000, refunded: 30000 })).toBe(
      "keep"
    );
  });

  it("does nothing for a payment of nothing", () => {
    expect(refundRule({ paidFor: "package", amount: 0, refunded: 0 })).toBe("keep");
  });
});

describe("a cohort installment", () => {
  it("resumes the plan when paid", () => {
    expect(installmentRule({ paid: true, nextAttempt: null })).toBe("resume");
  });

  it("waits while Stripe will try again, and pauses once it has stopped", () => {
    expect(installmentRule({ paid: false, nextAttempt: 1_800_000_000 })).toBe("wait");
    expect(installmentRule({ paid: false, nextAttempt: null })).toBe("pause");
  });
});

describe("a bank payment that failed", () => {
  it("takes back Practice or Pro, which were on while the money was on its way", () => {
    expect(bankFailureRule("subscription")).toBe("end-subscription");
  });

  it("has nothing to take back from a package or a seat, given only when the money arrives", () => {
    expect(bankFailureRule("payment")).toBe("nothing");
  });
});

describe("a school seat", () => {
  const freeEnd = endOfDayEverywhere("2027-08-31");

  it("counts the last free day everywhere", () => {
    expect(freeEnd).toBe("2027-09-01T12:00:00.000Z");
  });

  it("ends with the free year when there is no renewal, or it was cancelled", () => {
    expect(schoolSeatEndsAt({ freeUntil: "2027-08-31", renewal: null })).toBe(freeEnd);
    expect(
      schoolSeatEndsAt({
        freeUntil: "2027-08-31",
        renewal: { status: "canceled", currentPeriodEnd: "2028-08-31T00:00:00.000Z" },
      })
    ).toBe(freeEnd);
  });

  it("runs to the end of the paid year while the renewal is paid, or being retried", () => {
    for (const status of ["active", "past_due"])
      expect(
        schoolSeatEndsAt({
          freeUntil: "2027-08-31",
          renewal: { status, currentPeriodEnd: "2028-08-31T00:00:00.000Z" },
        })
      ).toBe("2028-08-31T00:00:00.000Z");
  });

  it("never ends before the free year does", () => {
    expect(
      schoolSeatEndsAt({
        freeUntil: "2027-08-31",
        renewal: { status: "trialing", currentPeriodEnd: "2027-08-31T00:00:00.000Z" },
      })
    ).toBe(freeEnd);
  });
});

describe("a bank payment that never arrived", () => {
  const done = { status: "complete", payment_status: "unpaid" };
  it("is told apart from one still on its way", async () => {
    const { bankFailed } = await import("./rules");
    expect(bankFailed({ ...done, payment_intent: { status: "requires_payment_method" } })).toBe(
      true
    );
    expect(bankFailed({ ...done, payment_intent: { status: "processing" } })).toBe(false);
    expect(bankFailed({ ...done, subscription: { status: "canceled" } })).toBe(true);
    expect(bankFailed({ ...done, subscription: { status: "active" } })).toBe(false);
    expect(
      bankFailed({
        status: "complete",
        payment_status: "paid",
        payment_intent: { status: "succeeded" },
      })
    ).toBe(false);
  });
});

describe("installmentsEnd: an installment plan that ends before every installment is paid", () => {
  const WEEK = 7 * 24 * 3600;
  const T = 1_800_000_000; // the end of the fortnight now running
  const base = {
    count: 3,
    everyWeeks: 2,
    paid: 1,
    billed: 1,
    latestPaid: true,
    periodEnd: T,
    status: "active",
    cancelAt: null as number | null,
    cancelAtPeriodEnd: false,
    endedAt: null as number | null,
    depositRefunded: false,
  };

  it("the parent's Cancel plan after the first installment: 2 unpaid, pauses when the fortnight runs out", () => {
    expect(installmentsEnd({ ...base, cancelAt: T })).toEqual({
      early: true,
      unpaid: 2,
      endsAt: T,
      pauseAt: T,
    });
    expect(installmentsEnd({ ...base, cancelAtPeriodEnd: true })).toMatchObject({ unpaid: 2 });
    // and once Stripe has ended it at that time
    expect(installmentsEnd({ ...base, status: "canceled", cancelAt: T, endedAt: T })).toMatchObject(
      {
        early: true,
        pauseAt: T,
      }
    );
  });

  it("a schedule set to end after its last installment is not early, at any point", () => {
    expect(installmentsEnd({ ...base, cancelAt: T + 4 * WEEK })).toEqual({ early: false });
    expect(installmentsEnd({ ...base, paid: 2, billed: 2, cancelAt: T + 2 * WEEK })).toEqual({
      early: false,
    });
    expect(installmentsEnd({ ...base, paid: 3, billed: 3, cancelAt: T })).toEqual({ early: false });
  });

  it("a failed installment Stripe is still trying is not a cancel: the failed-payment pause has it", () => {
    // the second installment is billed and owed; the schedule still ends after the third
    expect(
      installmentsEnd({
        ...base,
        billed: 2,
        latestPaid: false,
        status: "past_due",
        cancelAt: T + 2 * WEEK,
      })
    ).toEqual({ early: false });
    // Stripe gives up and ends the plan over it: the third is never billed, so it is early
    expect(
      installmentsEnd({
        ...base,
        billed: 2,
        latestPaid: false,
        status: "canceled",
        endedAt: T - WEEK,
      })
    ).toEqual({ early: true, unpaid: 2, endsAt: T - WEEK, pauseAt: T - WEEK });
  });

  it("never for a family that finished paying, or whose deposit came back", () => {
    expect(
      installmentsEnd({ ...base, paid: 3, billed: 3, status: "canceled", endedAt: T })
    ).toEqual({
      early: false,
    });
    expect(
      installmentsEnd({ ...base, status: "canceled", endedAt: T - WEEK, depositRefunded: true })
    ).toEqual({ early: false });
  });

  it("nothing while the plan is not set to end", () => {
    expect(installmentsEnd(base)).toEqual({ early: false });
    expect(installmentsEnd({ ...base, paid: 0 })).toEqual({ early: false });
  });

  it("an immediate cancel mid-fortnight keeps the days paid for", () => {
    expect(
      installmentsEnd({ ...base, paid: 2, billed: 2, status: "canceled", endedAt: T - WEEK })
    ).toEqual({
      early: true,
      unpaid: 1,
      endsAt: T - WEEK,
      pauseAt: T,
    });
  });

  it("an installment never paid gives no fortnight: it pauses when the plan ends", () => {
    expect(
      installmentsEnd({
        ...base,
        billed: 2,
        latestPaid: false,
        status: "canceled",
        endedAt: T - WEEK,
      })
    ).toMatchObject({ early: true, pauseAt: T - WEEK });
  });
});
