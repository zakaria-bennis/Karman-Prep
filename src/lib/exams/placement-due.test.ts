import { describe, expect, it } from "vitest";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { closeDayOf } from "@/lib/reserve/programs";
import {
  cohortStartOf,
  formatDueDay,
  placementDue,
  seatPlacementDue,
  weekStartOf,
} from "./placement-due";

describe("weekStartOf", () => {
  it("finds the Sunday on or before a day", () => {
    expect(weekStartOf("2027-01-04")).toBe("2027-01-03"); // a Monday
    expect(weekStartOf("2027-01-03")).toBe("2027-01-03"); // a Sunday stays
    expect(weekStartOf("2027-01-09")).toBe("2027-01-03"); // a Saturday
  });
});

describe("placementDue", () => {
  const start = "2027-01-04";

  it("is three days before the cohort's week for an early registration", () => {
    expect(placementDue(start, "2026-11-28")).toEqual({ due: "2026-12-31", late: false });
  });

  it("keeps the usual day for a registration on that day", () => {
    expect(placementDue(start, "2026-12-31")).toEqual({ due: "2026-12-31", late: false });
  });

  it("moves to the Sunday the week starts for a late registration", () => {
    expect(placementDue(start, "2027-01-01")).toEqual({ due: "2027-01-03", late: true });
    expect(placementDue(start, "2027-01-03")).toEqual({ due: "2027-01-03", late: true });
  });

  it("is the registration day once the cohort's week has begun", () => {
    expect(placementDue(start, "2027-01-05")).toEqual({ due: "2027-01-05", late: true });
  });

  it("crosses a month", () => {
    expect(placementDue("2027-03-01", "2027-02-01")).toEqual({ due: "2027-02-25", late: false });
  });

  it("gives the January cohort Thursday, December 31, even on the last day to register", () => {
    const { due } = placementDue(MARCH_PROGRAM.startDate, closeDayOf(MARCH_PROGRAM.startDate));
    expect(due).toBe("2026-12-31");
  });

  it("refuses a day it cannot read", () => {
    expect(() => placementDue("January 4", "2026-11-28")).toThrow();
  });
});

describe("formatDueDay", () => {
  it("names the weekday and the year", () => {
    expect(formatDueDay("2026-12-31")).toBe("Thursday, December 31, 2026");
  });
});

describe("seatPlacementDue", () => {
  it("uses the seat's cohort and the day it was paid for", () => {
    expect(cohortStartOf(MARCH_PROGRAM.id)).toBe(MARCH_PROGRAM.startDate);
    expect(seatPlacementDue(MARCH_PROGRAM.id, "2026-11-20T15:00:00Z", "2026-11-28")).toEqual({
      due: "2026-12-31",
      late: false,
    });
  });
  it("has no day for an SAT not chosen yet", () => {
    expect(seatPlacementDue("undecided", null, "2026-11-28")).toBeNull();
    expect(seatPlacementDue(null, null, "2026-11-28")).toBeNull();
  });
});
