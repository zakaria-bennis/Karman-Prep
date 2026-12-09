import { describe, expect, it } from "vitest";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { cohortSatDate, programSatDate } from "./cohort-sat";

const [MAY, JUNE] = NEXT_PROGRAMS;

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

describe("cohortSatDate", () => {
  it("takes the class's SAT over the seat's program", () => {
    // paid for March, moved by the founder to the May class: the May SAT
    expect(cohortSatDate({ classSatDates: [MAY.satDate], programIds: [MARCH_PROGRAM.id] })).toBe(
      MAY.satDate
    );
  });

  it("takes the seat's program when the student is not in a class yet", () => {
    expect(cohortSatDate({ classSatDates: [], programIds: [JUNE.id] })).toBe(JUNE.satDate);
  });

  it("takes the latest when there are several", () => {
    expect(cohortSatDate({ classSatDates: [], programIds: [JUNE.id, MARCH_PROGRAM.id] })).toBe(
      JUNE.satDate
    );
    expect(
      cohortSatDate({ classSatDates: ["2027-03-06T00:00:00+00:00", "2027-05-01"], programIds: [] })
    ).toBe("2027-05-01");
  });

  it("skips a class with no SAT set and falls back to the seat", () => {
    expect(cohortSatDate({ classSatDates: [null], programIds: [MAY.id] })).toBe(MAY.satDate);
  });

  it("is null when neither is known, so the saved date rules", () => {
    expect(
      cohortSatDate({ classSatDates: [null, "not a date"], programIds: ["undecided"] })
    ).toBeNull();
  });
});
