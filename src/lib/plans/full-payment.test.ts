// The free month of Pro after a Cohort paid in full at once (full-payment.ts), through the plan itself.
import { describe, expect, it, vi } from "vitest";
import { cohortSatsOf } from "./cohort-sat";
import type { DepositSeats } from "./cohort-opening";
import { freeMonthEndsAt, monthsAfter, onFreeMonth, paidAtOnce } from "./full-payment";
import { resolvePlan, type PlanGrant } from "./resolve";
import { grant, STUDENT, sub } from "./resolve.fake";

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests use a fake data source");
  },
}));

type Seat = { ref: string; programId: string; payment?: string | null };
const MAY = "cohort-may-2027";
const paid = (ref = "cs_full", extra: Partial<PlanGrant> = {}) =>
  grant(STUDENT, "cohort", "purchase", {
    sourceRef: ref,
    startsAt: "2027-01-10T12:00:00Z",
    ...extra,
  });
const full: Seat = { ref: "cs_full", programId: MAY, payment: "full" };

function plan(
  now: string,
  init: {
    grants?: PlanGrant[];
    seats?: Seat[];
    classes?: string[];
    deposits?: DepositSeats;
    subs?: ReturnType<typeof sub>[];
    saved?: string | null;
  } = {}
) {
  const p = resolvePlan({
    userId: STUDENT,
    subscriptions: init.subs ?? [],
    grants: init.grants ?? [paid()],
    satTestDate: init.saved ?? null,
    cohortSats: cohortSatsOf({ classSatDates: init.classes ?? [], seats: init.seats ?? [full] }),
    depositSeats: init.deposits,
    now: new Date(now),
  });
  return { ids: p.planIds, ends: p.sources[0]?.endsAt ?? null, sources: p.sources };
}

const SAT = cohortSatsOf({ classSatDates: [], seats: [full] }).seatDays.cs_full;
const after = `${monthsAfter(SAT, 0).slice(0, 8)}20T12:00:00Z`;
const nextDay = (day: string, hour: string) =>
  `${new Date(Date.parse(`${day}T00:00:00Z`) + 864e5).toISOString().slice(0, 10)}T${hour}:00Z`;

describe("a Cohort paid in full", () => {
  it("is the Cohort until its SAT day is over, then Pro for one more month, then Free", () => {
    expect(plan(nextDay(SAT, "11:59")).ids).toEqual(["cohort"]);
    const month = plan(nextDay(SAT, "12:00"));
    expect(month.ids).toEqual(["pro"]);
    expect(month.sources[0].kind).toBe("purchase");
    const last = monthsAfter(SAT, 1);
    expect(month.ends).toBe(new Date(nextDay(last, "12:00")).toISOString());
    expect(plan(nextDay(last, "11:59")).ids).toEqual(["pro"]);
    expect(plan(nextDay(last, "12:00")).ids).toEqual(["free"]);
  });
  it("gives nothing for the deposit, its installments all paid or not", () => {
    const seats = [{ ...full, payment: "installments" }];
    expect(plan(after, { seats }).ids).toEqual(["free"]);
    const deposits = {
      cs_full: { paidInFull: true, startDay: null, opensAt: null },
    };
    expect(plan(after, { seats, deposits }).ids).toEqual(["free"]);
    expect(plan(after, { seats: [], classes: [SAT], deposits }).ids).toEqual(["free"]);
  });
  it("is lost with a refunded seat", () => {
    expect(plan(after, { grants: [paid("cs_full", { revokedAt: after })] }).ids).toEqual(["free"]);
  });
  it("moves with a seat moved to a later SAT", () => {
    const later = monthsAfter(SAT, 1);
    expect(plan(after, { classes: [later] }).ids).toEqual(["cohort"]);
    expect(plan(nextDay(later, "12:00"), { classes: [later] }).ends).toBe(
      new Date(nextDay(monthsAfter(later, 1), "12:00")).toISOString()
    );
  });
  it("waits while no SAT is known: the Cohort itself stays open", () => {
    const seats = [{ ...full, programId: "undecided" }];
    expect(plan("2028-01-01T12:00:00Z", { seats }).ids).toEqual(["cohort"]);
  });
  it("sits beside a Pro plan the student pays for, which stays the one shown", () => {
    const p = plan(after, { subs: [sub(STUDENT, "pro")] });
    expect(p.ids).toEqual(["pro"]);
    expect(p.sources.map((s) => s.kind)).toEqual(["subscription", "purchase"]);
  });
  it("never shows beside another Cohort still on, and two that ended together give two months", () => {
    const two = [paid(), paid("cs_two")];
    const later = monthsAfter(SAT, 1);
    const seats = [full, { ...full, ref: "cs_two" }];
    expect(plan(after, { grants: two, seats, classes: [later] }).ids).toEqual(["cohort"]);
    expect(plan(after, { grants: two, seats }).ends).toBe(
      new Date(nextDay(monthsAfter(SAT, 2), "12:00")).toISOString()
    );
  });
});

describe("paidAtOnce", () => {
  const bought = (sourceRef: string | null, startsAt = "2027-01-10T12:00:00Z") => ({
    sourceRef,
    startsAt,
  });
  it("believes the seat's own record, old or new, and one settled by hand", () => {
    const payments = { cs_a: "full", "reservation:r": "full", cs_b: "installments", cs_c: null };
    expect(paidAtOnce(bought("cs_a", "2026-11-20T00:00:00Z"), { payments })).toBe(true);
    expect(paidAtOnce(bought("reservation:r"), { payments })).toBe(true);
    expect(paidAtOnce(bought("cs_b"), { payments })).toBe(false);
    expect(paidAtOnce(bought("cs_c"), { payments })).toBe(false);
  });
  it("tells a seat bought signed in by its missing deposit row, once those were kept", () => {
    expect(paidAtOnce(bought("cs_x"), {})).toBe(true);
    expect(paidAtOnce(bought("cs_x", "2026-12-20T00:00:00Z"), {})).toBe(false);
    expect(paidAtOnce(bought("by-hand"), {})).toBe(false);
    expect(paidAtOnce(bought(null), {})).toBe(false);
  });
});

describe("the month", () => {
  it("ends on the same day of the next month, or its last", () => {
    expect(monthsAfter("2027-03-13", 1)).toBe("2027-04-13");
    expect(monthsAfter("2027-01-31", 1)).toBe("2027-02-28");
    expect(monthsAfter("2026-12-05", 1)).toBe("2027-01-05");
    expect(freeMonthEndsAt([], new Date())).toBeNull();
  });
  it("is known by a Pro nobody buys", () => {
    expect(onFreeMonth([{ kind: "purchase", planId: "pro" }])).toBe(true);
    expect(onFreeMonth([{ kind: "subscription", planId: "pro" }])).toBe(false);
    expect(onFreeMonth()).toBe(false);
  });
});
