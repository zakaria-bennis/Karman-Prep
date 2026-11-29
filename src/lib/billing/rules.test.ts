import { describe, expect, it } from "vitest";
import {
  bankFailureRule,
  endOfDayEverywhere,
  installmentRule,
  refundRule,
  schoolSeatEndsAt,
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
