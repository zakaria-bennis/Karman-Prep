import { describe, expect, it } from "vitest";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { cohortSatDays, cohortSatFor, programSatDate } from "./cohort-sat";

const [MAY, JUNE] = NEXT_PROGRAMS;
/** For a purchase made before every SAT below: the latest one. */
const latest = (input: Parameters<typeof cohortSatDays>[0]) =>
  cohortSatFor(cohortSatDays(input), "2026-10-01T15:00:00Z");

describe("programSatDate", () => {
  it("reads each program's SAT from offer.ts", () => {
    expect(programSatDate(MARCH_PROGRAM.id)).toBe(MARCH_PROGRAM.satDate);
    expect(programSatDate(MAY.id)).toBe(MAY.satDate);
  });

  it("knows no SAT for an unsettled or unknown program", () => {
    expect(programSatDate("undecided")).toBeNull();
    expect(programSatDate("cohort-nowhere")).toBeNull();
    expect(programSatDate(null)).toBeNull();
  });
});

describe("cohortSatDays, for a purchase made before them all", () => {
  it("a move to a later class extends it", () => {
    // paid for March, moved by the founder to the May class: the May SAT
    expect(latest({ classSatDates: [MAY.satDate], programIds: [MARCH_PROGRAM.id] })).toBe(
      MAY.satDate
    );
  });

  it("an old, finished class never cuts short a new seat that is not placed yet", () => {
    // a returning student: last fall's class (its SAT passed, left_at never set) and a new paid seat
    expect(latest({ classSatDates: ["2026-11-07"], programIds: [MAY.id] })).toBe(MAY.satDate);
  });

  it("a move to an earlier class does not cut it short (errs toward the payer)", () => {
    expect(latest({ classSatDates: [MARCH_PROGRAM.satDate], programIds: [JUNE.id] })).toBe(
      JUNE.satDate
    );
  });

  it("takes the seat's program when the student is not in a class yet", () => {
    expect(latest({ classSatDates: [], programIds: [JUNE.id] })).toBe(JUNE.satDate);
  });

  it("takes the latest when there are several", () => {
    expect(latest({ classSatDates: [], programIds: [JUNE.id, MARCH_PROGRAM.id] })).toBe(
      JUNE.satDate
    );
    expect(
      latest({ classSatDates: ["2027-03-06T00:00:00+00:00", "2027-05-01"], programIds: [] })
    ).toBe("2027-05-01");
  });

  it("skips a class with no SAT set and falls back to the seat", () => {
    expect(latest({ classSatDates: [null], programIds: [MAY.id] })).toBe(MAY.satDate);
  });

  it("is null when neither is known, so the saved date rules", () => {
    expect(latest({ classSatDates: [null, "not a date"], programIds: ["undecided"] })).toBeNull();
  });
});

describe("cohortSatFor: only a SAT still ahead when the purchase was made dates it", () => {
  const days = ["2026-11-07", "2027-03-06"];

  it("a class whose SAT had passed is an earlier cohort, not this purchase's", () => {
    // bought again in December, signed in, no seat: only last fall's class is known
    expect(cohortSatFor(["2026-11-07"], "2026-12-09T15:00:00Z")).toBeNull();
    expect(cohortSatFor(days, "2026-12-09T15:00:00Z")).toBe("2027-03-06");
  });

  it("a purchase made on the SAT day itself is not dated by that SAT", () => {
    expect(cohortSatFor(["2026-11-07"], "2026-11-07T14:00:00Z")).toBeNull();
    expect(cohortSatFor(["2026-11-07"], "2026-11-06T23:59:00Z")).toBe("2026-11-07");
  });

  it("keeps the latest still ahead, and reads every day as a date", () => {
    expect(cohortSatFor(days, "2026-10-01T15:00:00Z")).toBe("2027-03-06");
    expect(cohortSatFor(["2027-03-06T00:00:00+00:00", "nope"], "2026-10-01T15:00:00Z")).toBe(
      "2027-03-06"
    );
    expect(cohortSatFor([], "2026-10-01T15:00:00Z")).toBeNull();
  });

  it("an unreadable start keeps the latest (never cuts a purchase short)", () => {
    expect(cohortSatFor(days, "not a time")).toBe("2027-03-06");
  });
});
