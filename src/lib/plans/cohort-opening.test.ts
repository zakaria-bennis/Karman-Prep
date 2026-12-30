// When a Cohort seat opens (founder, 2026-12-28): held with the deposit, two weeks before the first class,
// at the start of that day in Central; paid in full (founder, 2026-12-30), a month before it.
import { describe, expect, it } from "vitest";
import { DEPOSIT_OPENS, FULL_OPENS, NEXT_PROGRAMS, NOT_RUNNING } from "@/lib/marketing/offer";
import {
  openedAt,
  openingDay,
  openingOf,
  opensOn,
  programStartDay,
  seatClassOf,
  seatStartDay,
  type SeatClass,
} from "./cohort-opening";
import { DAY, NOW, STUDENT, at, fakeSource, grant, sub } from "./resolve.fake";
import { getPlan } from "./resolve";

const [MAY, JUNE] = NEXT_PROGRAMS;
const PAID_AT = "2026-12-29T18:00:00.000Z";
const klass = (over: Partial<SeatClass> = {}): SeatClass => ({
  id: "class-1",
  satDate: MAY.satDate,
  joinedAt: "2027-01-10T18:00:00.000Z",
  firstSession: null,
  ...over,
});
const sold = (programId: string | null, startDay: string | null = null) => ({
  programId,
  startDay,
});

describe("the opening day", () => {
  it("is two weeks before the first class, at midnight Central", () => {
    expect(DEPOSIT_OPENS.daysBefore).toBe(14);
    expect(opensOn("2027-03-01")?.toISOString()).toBe("2027-02-15T06:00:00.000Z");
    // the clocks have changed by April
    expect(opensOn("2027-04-05")?.toISOString()).toBe("2027-03-22T05:00:00.000Z");
    expect(openingDay("2027-02-15T06:00:00.000Z")).toBe("February 15");
  });

  it("opens on that moment, not a second before", () => {
    const seat = { paidInFull: false, monthWhenFull: true, startDay: "2027-03-01", opensAt: null };
    expect(openingOf(seat, new Date("2027-02-15T05:59:59.000Z"))).toEqual({
      open: false,
      at: "2027-02-15T06:00:00.000Z",
    });
    expect(openingOf(seat, new Date("2027-02-15T06:00:00.000Z"))).toEqual({ open: true });
  });

  it("is the same day of the month before when paid in full, at midnight Central", () => {
    expect(FULL_OPENS.monthsBefore).toBe(1);
    expect(opensOn("2027-03-01", true)?.toISOString()).toBe("2027-02-01T06:00:00.000Z");
    expect(opensOn("2027-04-05", true)?.toISOString()).toBe("2027-03-05T06:00:00.000Z");
    expect(opensOn("2027-05-10", true)?.toISOString()).toBe("2027-04-10T05:00:00.000Z");
    // a month with fewer days gives its last, and January goes back a year
    expect(opensOn("2027-03-31", true)?.toISOString()).toBe("2027-02-28T06:00:00.000Z");
    expect(opensOn("2028-01-15", true)?.toISOString()).toBe("2027-12-15T06:00:00.000Z");
  });

  it("waits when paid in full early, and is at once inside the month", () => {
    const seat = { paidInFull: true, monthWhenFull: true, startDay: "2027-03-01", opensAt: null };
    const at = "2027-02-01T06:00:00.000Z";
    expect(openingOf(seat, new Date(PAID_AT))).toEqual({ open: false, at, full: true });
    expect(openingOf(seat, new Date(at))).toEqual({ open: true });
    // no class settled: it waits for its day, as with the deposit
    expect(openingOf({ ...seat, startDay: null }, new Date(PAID_AT))).toEqual({
      open: false,
      at: null,
      full: true,
    });
  });

  it("moves a deposit to the month before once every installment is paid", () => {
    const seat = {
      paidInFull: true,
      monthWhenFull: true,
      startDay: "2027-03-01",
      opensAt: "2027-02-15T06:00:00.000Z",
    };
    expect(openingOf(seat, new Date("2027-02-05T12:00:00.000Z"))).toEqual({ open: true });
    expect(openingOf(seat, new Date(PAID_AT))).toMatchObject({ at: "2027-02-01T06:00:00.000Z" });
  });

  it("is at once for a deposit of the earlier terms paid up, inside the two weeks, or a seat with other terms", () => {
    const now = new Date("2027-02-20T12:00:00.000Z");
    expect(
      openingOf({ paidInFull: true, monthWhenFull: false, startDay: null, opensAt: null }, now)
    ).toEqual({
      open: true,
    });
    expect(
      openingOf(
        { paidInFull: false, monthWhenFull: true, startDay: "2027-03-01", opensAt: null },
        now
      )
    ).toEqual({
      open: true,
    });
    expect(openingOf(undefined, now)).toEqual({ open: true });
  });

  it("stays open once it has opened, when the class moves later or has no day", () => {
    const opensAt = "2027-02-15T06:00:00.000Z";
    const now = new Date("2027-02-20T12:00:00.000Z");
    for (const startDay of ["2027-03-16", null])
      expect(openingOf({ paidInFull: false, monthWhenFull: true, startDay, opensAt }, now)).toEqual(
        { open: true }
      );
    // not opened yet: the day follows the class
    expect(
      openingOf(
        { paidInFull: false, monthWhenFull: true, startDay: "2027-03-16", opensAt },
        new Date(PAID_AT)
      )
    ).toEqual({ open: false, at: "2027-03-02T06:00:00.000Z" });
  });

  it("is not known while no class is settled", () => {
    const now = new Date(PAID_AT);
    expect(
      openingOf({ paidInFull: false, monthWhenFull: true, startDay: null, opensAt: null }, now)
    ).toEqual({
      open: false,
      at: null,
    });
    expect(programStartDay("undecided")).toBeNull();
    expect(programStartDay(NOT_RUNNING[0], "2027-01-04")).toBeNull();
    // a cohort the site no longer lists keeps the day it was sold with
    expect(programStartDay("cohort-gone", "2027-01-11")).toBe("2027-01-11");
  });
});

describe("the day an open seat's Pro opened", () => {
  const now = new Date("2027-02-20T12:00:00.000Z");
  const seat = { paidInFull: true, monthWhenFull: true, startDay: "2027-03-01", opensAt: null };

  it("is its opening, by how it was paid, and the kept one once a class moved", () => {
    expect(openedAt(seat, PAID_AT, now)).toBe("2027-02-01T06:00:00.000Z");
    expect(openedAt({ ...seat, paidInFull: false }, PAID_AT, now)).toBe("2027-02-15T06:00:00.000Z");
    const opensAt = "2027-02-10T06:00:00.000Z";
    expect(openedAt({ ...seat, startDay: "2027-04-01", opensAt }, PAID_AT, now)).toBe(opensAt);
  });

  it("is the day it was paid when that came later, or for a seat open from the start", () => {
    const late = "2027-02-18T18:00:00.000Z";
    expect(openedAt(seat, late, now)).toBe(late);
    expect(openedAt(undefined, PAID_AT, now)).toBe(PAID_AT);
  });
});

describe("the class a seat follows", () => {
  const deposit = { programId: MAY.id as string, cohortId: null, paidAt: PAID_AT };

  it("is the one the student was placed in, the latest when moved", () => {
    const moved = klass({ id: "b", satDate: JUNE.satDate, joinedAt: "2027-02-01T00:00:00.000Z" });
    expect(seatClassOf(deposit, [klass(), moved])?.id).toBe("b");
    expect(seatStartDay(sold(MAY.id), moved)).toBe(JUNE.startDate);
  });

  it("is never an earlier cohort's class still on the account", () => {
    const old = klass({ satDate: "2026-12-05", joinedAt: "2026-10-01T00:00:00.000Z" });
    expect(seatClassOf(deposit, [old])).toBeNull();
    expect(seatStartDay(sold(MAY.id), null)).toBe(MAY.startDate);
  });

  it("counts the class it was bought for, placed before paying", () => {
    const before = klass({ id: "c", satDate: null, joinedAt: "2026-12-01T00:00:00.000Z" });
    expect(seatClassOf({ ...deposit, cohortId: "c" }, [before])?.id).toBe("c");
    // a class with no date of its own keeps the cohort's
    expect(seatStartDay(sold(MAY.id), before)).toBe(MAY.startDate);
  });

  it("keeps the week's day for a first class inside that week, and follows one that moved", () => {
    const first = (firstSession: string) => seatStartDay(sold(MAY.id), klass({ firstSession }));
    expect(first("2027-03-03T23:00:00.000Z")).toBe("2027-03-01");
    expect(first("2027-03-15T23:00:00.000Z")).toBe("2027-03-15");
    expect(first("2027-02-22T23:00:00.000Z")).toBe("2027-02-22");
  });

  it("takes a seat with no date from its class", () => {
    expect(seatStartDay(sold("undecided"), klass())).toBe(MAY.startDate);
  });
});

describe("the student's plan", () => {
  const seat = grant(STUDENT, "cohort", "purchase", { sourceRef: "cs_deposit" });
  const planWith = (
    init: Parameters<typeof fakeSource>[0],
    startDay: string | null,
    now = NOW,
    opensAt: string | null = null
  ) =>
    getPlan(
      STUDENT,
      {
        ...fakeSource(init).source,
        depositSeats: async () => ({
          cs_deposit: { paidInFull: false, monthWhenFull: true, startDay, opensAt },
        }),
      },
      now
    );
  const day = (days: number) => at(days).slice(0, 10);

  it("is Free, with the opening day, before the seat opens", async () => {
    const plan = await planWith({ grants: [seat] }, day(40));
    expect(plan.planId).toBe("free");
    expect(plan.sources).toEqual([]);
    expect(plan.cohortOpens?.at).toBe(opensOn(day(40))?.toISOString());
  });

  it("is the Cohort once it opens", async () => {
    const later = new Date(NOW.getTime() + 27 * DAY);
    const plan = await planWith({ grants: [seat] }, day(40), later);
    expect(plan.planId).toBe("cohort");
    expect(plan.cohortOpens).toBeUndefined();
  });

  it("stays the Cohort when the class moves after the opening", async () => {
    const plan = await planWith({ grants: [seat] }, day(40), NOW, at(-1));
    expect(plan.planId).toBe("cohort");
    expect(plan.cohortOpens).toBeUndefined();
  });

  it("stays the plan they already have meanwhile", async () => {
    const pro = await planWith({ grants: [seat], subscriptions: [sub(STUDENT, "pro")] }, null);
    expect(pro.planId).toBe("pro");
    expect(pro.cohortOpens).toEqual({ at: null });
    const trial = await planWith(
      { grants: [seat], subscriptions: [sub(STUDENT, "pro", "trialing", 2)] },
      day(40)
    );
    expect(trial.planId).toBe("pro");
    const hours = grant(STUDENT, "private-10", "purchase");
    expect((await planWith({ grants: [seat, hours] }, day(40))).planIds).toEqual(["private-10"]);
  });

  it("is the Cohort at once for a seat that is not on these terms", async () => {
    const { source } = fakeSource({ grants: [seat] });
    expect((await getPlan(STUDENT, source, NOW)).planId).toBe("cohort");
    const none = { ...source, depositSeats: async () => ({}) };
    expect((await getPlan(STUDENT, none, NOW)).planId).toBe("cohort");
  });

  it("is not opened when the deposit cannot be read", async () => {
    const { source } = fakeSource({ grants: [seat] });
    const down = {
      ...source,
      depositSeats: async () => {
        throw new Error("down");
      },
    };
    await expect(getPlan(STUDENT, down, NOW)).rejects.toThrow("down");
  });
});
