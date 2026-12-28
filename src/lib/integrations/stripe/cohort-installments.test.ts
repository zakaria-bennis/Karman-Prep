import { describe, expect, it } from "vitest";
import { FIRST_COHORT, MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { cohortBillingAnchor, cohortStartDate } from "./cohort-installments";
import { cohortInstallmentSpecs } from "./prices";

describe("the cohort instalment plan", () => {
  it("adds up to the cohort price: the deposit and three payments", () => {
    const { deposit, installment } = cohortInstallmentSpecs();
    expect(deposit.amount + MARCH_PROGRAM.installments.count * installment.amount).toBe(
      MARCH_PROGRAM.price
    );
    expect(deposit.intervalMonths).toBeNull();
    expect(installment.intervalMonths).toBeNull();
    expect(installment.intervalWeeks).toBe(2);
  });

  it("starts the monthly payments on the cohort's start date, if it is still ahead", () => {
    const anchor = cohortBillingAnchor(new Date("2026-11-08T12:00:00Z"), "2027-01-04");
    expect(anchor).toBe(Date.parse("2027-01-04T12:00:00Z") / 1000);
    expect(cohortBillingAnchor(new Date("2027-01-03T12:00:00Z"), "2027-01-04")).toBeNull();
    expect(cohortBillingAnchor(new Date("2027-02-01T12:00:00Z"), "2027-01-04")).toBeNull();
  });

  it("uses the start date of the cohort the seat is in, not always the first cohort's", () => {
    expect(cohortStartDate(MARCH_PROGRAM.id)).toBe(MARCH_PROGRAM.startDate);
    for (const later of NEXT_PROGRAMS) {
      expect(cohortStartDate(later.id)).toBe(later.startDate);
      // a deposit paid today for a later cohort: the first payment waits for that cohort's first day
      const anchor = cohortBillingAnchor(
        new Date("2026-12-01T12:00:00Z"),
        cohortStartDate(later.id)
      );
      expect(anchor).toBe(Date.parse(`${later.startDate}T12:00:00Z`) / 1000);
    }
  });

  it("bills an undecided family from the first class still open on the day they pay", () => {
    const [first, next] = NEXT_PROGRAMS;
    const early = new Date("2026-12-28T12:00:00Z");
    // never from a class that does not run
    expect(cohortStartDate("undecided", early)).toBe(FIRST_COHORT.startDate);
    expect(cohortStartDate(undefined, early)).toBe(first.startDate);
    // March 1 has closed, April 5 is still open: nothing is charged before April 5
    const late = new Date("2027-02-25T12:00:00Z");
    expect(cohortStartDate("undecided", late)).toBe(next.startDate);
    expect(cohortBillingAnchor(late, cohortStartDate("undecided", late))).toBe(
      Date.parse(`${next.startDate}T12:00:00Z`) / 1000
    );
    // none open any more: the first class, as before
    expect(cohortStartDate("undecided", new Date("2030-01-01T12:00:00Z"))).toBe(
      FIRST_COHORT.startDate
    );
  });
});
