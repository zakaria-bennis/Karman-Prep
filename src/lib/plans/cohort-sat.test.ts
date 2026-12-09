import { describe, expect, it } from "vitest";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { cohortSatFor, cohortSatsOf, latestCohortSat, programSatDate } from "./cohort-sat";

const [MAY, JUNE] = NEXT_PROGRAMS;
const MARCH = MARCH_PROGRAM.satDate; // Saturday 2027-03-06
/** A purchase made before every SAT below. */
const EARLY = "2026-10-01T15:00:00Z";

/** The SAT for a purchase with this seat (ref "cs_own") among the student's classes and seats. */
const satFor = (
  classSatDates: (string | null)[],
  seats: { ref: string; programId: string | null }[],
  startsAt: string | null = EARLY,
  sourceRef: string | null = "cs_own"
) => cohortSatFor(cohortSatsOf({ classSatDates, seats }), { startsAt, sourceRef });

describe("programSatDate", () => {
  it("reads each program's SAT from offer.ts", () => {
    expect(programSatDate(MARCH_PROGRAM.id)).toBe(MARCH);
    expect(programSatDate(MAY.id)).toBe(MAY.satDate);
  });

  it("knows no SAT for an unsettled or unknown program", () => {
    expect(programSatDate("undecided")).toBeNull();
    expect(programSatDate("cohort-nowhere")).toBeNull();
    expect(programSatDate(null)).toBeNull();
  });
});

describe("cohortSatFor, for a purchase made before them all", () => {
  it("a move to a later class extends it", () => {
    // paid for March, moved by the founder to the May class: the May SAT
    expect(satFor([MAY.satDate], [{ ref: "cs_own", programId: MARCH_PROGRAM.id }])).toBe(
      MAY.satDate
    );
  });

  it("an old, finished class never cuts short a new seat that is not placed yet", () => {
    // a returning student: last fall's class (its SAT passed, left_at never set) and a new paid seat
    expect(satFor(["2026-11-07"], [{ ref: "cs_own", programId: MAY.id }])).toBe(MAY.satDate);
  });

  it("a move to an earlier class does not cut it short (errs toward the payer)", () => {
    expect(satFor([MARCH], [{ ref: "cs_own", programId: JUNE.id }])).toBe(JUNE.satDate);
  });

  it("takes the seat's program when the student is not in a class yet", () => {
    expect(satFor([], [{ ref: "cs_own", programId: JUNE.id }])).toBe(JUNE.satDate);
  });

  it("two classes with SATs ahead: the later one", () => {
    expect(satFor([MARCH, MAY.satDate], [])).toBe(MAY.satDate);
    expect(satFor(["2027-03-06T00:00:00+00:00", "2027-05-01"], [])).toBe("2027-05-01");
  });

  it("a class with no SAT date is ignored", () => {
    expect(satFor([null], [{ ref: "cs_own", programId: MAY.id }])).toBe(MAY.satDate);
    expect(satFor([null], [])).toBeNull();
  });

  it("is null when nothing is known, so the saved date rules", () => {
    expect(satFor([null, "not a date"], [{ ref: "cs_own", programId: "undecided" }])).toBeNull();
  });

  it("two seats on one reference keep the later SAT", () => {
    const sats = cohortSatsOf({
      classSatDates: [],
      seats: [
        { ref: "cs_own", programId: JUNE.id },
        { ref: "cs_own", programId: MARCH_PROGRAM.id },
      ],
    });
    expect(sats.seatDays).toEqual({ cs_own: JUNE.satDate });
  });
});

describe("cohortSatFor: a SAT dates a purchase only if it was still on sale then", () => {
  it("a class whose SAT had passed is an earlier cohort, not this purchase's", () => {
    // bought again in December, signed in, no seat: only last fall's class is known
    expect(satFor(["2026-11-07"], [], "2026-12-09T15:00:00Z")).toBeNull();
    expect(satFor(["2026-11-07", MARCH], [], "2026-12-09T15:00:00Z")).toBe(MARCH);
  });

  it("a purchase that starts after every SAT has none of its own: the saved date rules", () => {
    expect(satFor(["2026-11-07", "2026-12-05"], [], "2027-01-04T15:00:00Z")).toBeNull();
  });

  it("11 pm Central the Friday before (already Saturday in UTC) keeps that Saturday's SAT", () => {
    // Friday 2027-03-05, 11:00 pm Central = 2027-03-06 05:00 UTC
    expect(satFor([MARCH], [], "2027-03-06T05:00:00Z")).toBe(MARCH);
    expect(satFor([MARCH], [], "2027-03-06T05:59:00Z")).toBe(MARCH);
  });

  it("from midnight Central on the SAT day, when its sale has stopped, it does not", () => {
    // midnight Central = 06:00 UTC in March (CST)
    expect(satFor([MARCH], [], "2027-03-06T06:00:00Z")).toBeNull();
    expect(satFor(["2026-11-07"], [], "2026-11-07T14:00:00Z")).toBeNull();
  });

  it("an unreadable or missing start keeps every SAT (never cuts a purchase short)", () => {
    expect(satFor(["2026-11-07", MARCH], [], "not a time")).toBe(MARCH);
    expect(satFor(["2026-11-07", MARCH], [], null)).toBe(MARCH);
  });
});

describe("the purchase's own seat always dates it (review of PR 571)", () => {
  it("a seat paid in November for March, first claimed after the March SAT, keeps March", () => {
    // the seat link writes the plan when the student claims it, so the plan starts after its SAT
    expect(
      satFor(
        [],
        [{ ref: "reservation:seat-1", programId: MARCH_PROGRAM.id }],
        "2027-03-10T15:00:00Z",
        "reservation:seat-1"
      )
    ).toBe(MARCH);
  });

  it("another purchase's seat counts only while still on sale, as a class does", () => {
    const seats = [
      { ref: "cs_old", programId: MARCH_PROGRAM.id },
      { ref: "cs_own", programId: null },
    ];
    expect(satFor([], seats, "2027-04-01T15:00:00Z")).toBeNull();
    expect(satFor([], seats, "2027-01-04T15:00:00Z")).toBe(MARCH);
  });

  it("latestCohortSat takes its own SAT and later others", () => {
    expect(
      latestCohortSat({ own: [MARCH], others: [MAY.satDate], startsAt: "2027-04-01T00:00:00Z" })
    ).toBe(MAY.satDate);
    expect(latestCohortSat({ own: [], others: [], startsAt: null })).toBeNull();
  });
});
