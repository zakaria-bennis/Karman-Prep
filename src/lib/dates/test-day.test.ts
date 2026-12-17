import { describe, expect, it } from "vitest";
import {
  centralDay,
  daysUntil,
  dayOf,
  endOfCentralDay,
  lastTestDate,
  nearestTestDate,
  savedTestDate,
  savedTestDatePassed,
  testDateOpen,
} from "./test-day";

// Fixed instants, written in UTC with their Central time beside them. Central is UTC-6 in winter
// (CST) and UTC-5 in summer (CDT); in 2027 the clocks change on March 14 and November 7.
const at = (iso: string) => new Date(iso);

describe("centralDay", () => {
  it("is the Central calendar day, not the UTC one", () => {
    expect(centralDay(at("2026-12-05T05:30:00Z"))).toBe("2026-12-04"); // Dec 4, 23:30 CST
    expect(centralDay(at("2026-12-05T06:30:00Z"))).toBe("2026-12-05"); // Dec 5, 00:30 CST
    expect(centralDay(at("2026-12-04T23:00:00Z"))).toBe("2026-12-04"); // Dec 4, 17:00 CST
  });

  it("holds across the March change (2027-03-14)", () => {
    expect(centralDay(at("2027-03-14T05:30:00Z"))).toBe("2027-03-13"); // Mar 13, 23:30 CST
    expect(centralDay(at("2027-03-14T06:30:00Z"))).toBe("2027-03-14"); // Mar 14, 00:30 CST
    expect(centralDay(at("2027-03-15T04:30:00Z"))).toBe("2027-03-14"); // Mar 14, 23:30 CDT
    expect(centralDay(at("2027-03-15T05:30:00Z"))).toBe("2027-03-15"); // Mar 15, 00:30 CDT
  });

  it("holds across the November change (2027-11-07)", () => {
    expect(centralDay(at("2027-11-07T04:30:00Z"))).toBe("2027-11-06"); // Nov 6, 23:30 CDT
    expect(centralDay(at("2027-11-07T05:30:00Z"))).toBe("2027-11-07"); // Nov 7, 00:30 CDT
    expect(centralDay(at("2027-11-08T05:30:00Z"))).toBe("2027-11-07"); // Nov 7, 23:30 CST
    expect(centralDay(at("2027-11-08T06:30:00Z"))).toBe("2027-11-08"); // Nov 8, 00:30 CST
  });

  it("takes a number of milliseconds too", () => {
    expect(centralDay(Date.parse("2026-12-05T06:30:00Z"))).toBe("2026-12-05");
  });
});

describe("testDateOpen", () => {
  const sat = "2027-03-06";
  it("is open the day before, through 23:59 Central", () => {
    expect(testDateOpen(sat, at("2027-03-05T18:00:00Z"))).toBe(true); // Mar 5, noon CST
    expect(testDateOpen(sat, at("2027-03-06T05:30:00Z"))).toBe(true); // Mar 5, 23:30 CST
  });

  it("is closed on the test day itself from midnight Central", () => {
    expect(testDateOpen(sat, at("2027-03-06T06:30:00Z"))).toBe(false); // Mar 6, 00:30 CST
    expect(testDateOpen(sat, at("2027-03-06T23:30:00Z"))).toBe(false); // Mar 6, 17:30 CST
  });

  it("is closed once the date has passed", () => {
    expect(testDateOpen("2026-12-05", at("2026-12-08T18:00:00Z"))).toBe(false);
  });

  it("is closed with no date or a malformed one", () => {
    expect(testDateOpen(null, at("2026-12-08T18:00:00Z"))).toBe(false);
    expect(testDateOpen(undefined)).toBe(false);
    expect(testDateOpen("March 6", at("2026-12-08T18:00:00Z"))).toBe(false);
  });

  it("reads a date column with a time on it as its day", () => {
    expect(testDateOpen("2027-03-06T00:00:00+00:00", at("2027-03-06T05:30:00Z"))).toBe(true);
  });
});

describe("endOfCentralDay", () => {
  it("is midnight Central at the end of the day", () => {
    expect(endOfCentralDay("2026-12-28").toISOString()).toBe("2026-12-29T06:00:00.000Z"); // CST
    expect(endOfCentralDay("2027-06-04").toISOString()).toBe("2027-06-05T05:00:00.000Z"); // CDT
  });

  it("is right on both sides of the March change", () => {
    expect(endOfCentralDay("2027-03-13").toISOString()).toBe("2027-03-14T06:00:00.000Z"); // still CST
    expect(endOfCentralDay("2027-03-14").toISOString()).toBe("2027-03-15T05:00:00.000Z"); // now CDT
  });

  it("is right on both sides of the November change", () => {
    expect(endOfCentralDay("2027-11-06").toISOString()).toBe("2027-11-07T05:00:00.000Z"); // still CDT
    expect(endOfCentralDay("2027-11-07").toISOString()).toBe("2027-11-08T06:00:00.000Z"); // now CST
  });

  it("refuses a day that is not YYYY-MM-DD, or not a real day, rather than rolling over", () => {
    for (const bad of ["Dec 28", "2027-13-40", "2027-02-30", "2027-03-06xyz", "2027-03-06T00:00Z"])
      expect(() => endOfCentralDay(bad)).toThrow();
  });
});

describe("dayOf: a real calendar day only", () => {
  it("reads a day, or a timestamp that starts with one", () => {
    expect(dayOf("2027-03-06")).toBe("2027-03-06");
    expect(dayOf("2027-03-06T00:00:00+00:00")).toBe("2027-03-06");
    expect(dayOf("2028-02-29")).toBe("2028-02-29"); // a leap day
  });

  it("refuses impossible days and stray text", () => {
    for (const bad of ["2027-13-40", "2027-02-30", "2027-02-29", "2027-03-06xyz", "2027-3-6", ""])
      expect(dayOf(bad)).toBeNull();
    expect(dayOf(null)).toBeNull();
  });

  it("so testDateOpen is false for them", () => {
    const now = at("2026-12-08T18:00:00Z");
    for (const bad of ["2027-13-40", "2027-02-30", "2027-03-06xyz"])
      expect(testDateOpen(bad, now)).toBe(false);
  });
});

describe("a saved date stays the student's through the test day", () => {
  const sat = "2027-03-06";
  it("the day before: still ahead, and open to offer", () => {
    const t = at("2027-03-06T05:30:00Z"); // Mar 5, 23:30 CST
    expect(savedTestDatePassed(sat, t)).toBe(false);
    expect(savedTestDate(sat, t)).toBe(sat);
    expect(testDateOpen(sat, t)).toBe(true);
  });

  it("the test day, from 00:30 to 23:30 Central: still theirs, though no longer offered", () => {
    for (const t of [at("2027-03-06T06:30:00Z"), at("2027-03-07T05:30:00Z")]) {
      expect(savedTestDatePassed(sat, t)).toBe(false);
      expect(savedTestDate(sat, t)).toBe(sat);
      expect(testDateOpen(sat, t)).toBe(false);
    }
  });

  it("from 00:30 Central the next day: passed", () => {
    const t = at("2027-03-07T06:30:00Z"); // Mar 7, 00:30 CST
    expect(savedTestDatePassed(sat, t)).toBe(true);
    expect(savedTestDate(sat, t)).toBeNull();
  });

  it("no date, or a malformed one, is none: not passed and not held", () => {
    const t = at("2027-03-07T06:30:00Z");
    for (const d of [null, "", "2027-02-30"]) {
      expect(savedTestDatePassed(d, t)).toBe(false);
      expect(savedTestDate(d, t)).toBeNull();
    }
  });
});

describe("daysUntil: whole Central days", () => {
  it("counts by the Central day on both sides of midnight", () => {
    expect(daysUntil("2027-03-06", at("2027-03-05T05:30:00Z"))).toBe(2); // Mar 4, 23:30 CST
    expect(daysUntil("2027-03-06", at("2027-03-06T05:30:00Z"))).toBe(1); // Mar 5, 23:30 CST
    expect(daysUntil("2027-03-06", at("2027-03-06T06:30:00Z"))).toBe(0); // the day, 00:30 CST
    expect(daysUntil("2027-03-06", at("2027-03-07T06:30:00Z"))).toBe(-1);
  });

  it("is not thrown by the spring change of clocks", () => {
    // Mar 14, 2027, 23:30 CDT, to the May SAT: whole days, not 23-hour ones
    expect(daysUntil("2027-05-01", at("2027-03-15T04:30:00Z"))).toBe(48);
  });

  it("has no count for no date or a malformed one", () => {
    expect(daysUntil(null)).toBeNull();
    expect(daysUntil("2027-02-30")).toBeNull();
  });
});

describe("nearestTestDate", () => {
  const chosen = ["2027-05-01", "2027-03-06", "2026-12-05", "not a date"];

  it("is the nearest chosen date still the student's, through its own test day", () => {
    expect(nearestTestDate(chosen, at("2027-01-10T18:00:00Z"))).toBe("2027-03-06");
    expect(nearestTestDate(chosen, at("2027-03-07T05:30:00Z"))).toBe("2027-03-06"); // Mar 6, 23:30 CST
  });

  it("moves to the next date at Central midnight, not UTC midnight", () => {
    expect(nearestTestDate(chosen, at("2027-03-07T00:30:00Z"))).toBe("2027-03-06"); // Mar 6, 18:30 CST
    expect(nearestTestDate(chosen, at("2027-03-07T06:30:00Z"))).toBe("2027-05-01"); // Mar 7, 00:30 CST
  });

  it("holds across the March clock change", () => {
    const dates = ["2027-03-13", "2027-03-20"];
    expect(nearestTestDate(dates, at("2027-03-14T05:30:00Z"))).toBe("2027-03-13"); // Mar 13, 23:30 CST
    expect(nearestTestDate(dates, at("2027-03-14T06:30:00Z"))).toBe("2027-03-20"); // Mar 14, 00:30 CST
  });

  it("is null once every date has passed, or with none", () => {
    expect(nearestTestDate(chosen, at("2027-05-02T06:30:00Z"))).toBeNull(); // May 2, 01:30 CDT
    expect(nearestTestDate([], at("2027-01-10T18:00:00Z"))).toBeNull();
  });
});

describe("lastTestDate", () => {
  it("is the latest chosen date, passed or not, ignoring malformed ones", () => {
    expect(lastTestDate(["2027-03-06", "2027-05-01", "2026-12-05", "2027-02-30"])).toBe(
      "2027-05-01"
    );
    expect(lastTestDate(["2026-12-05"])).toBe("2026-12-05");
  });

  it("is null with none", () => {
    expect(lastTestDate([])).toBeNull();
    expect(lastTestDate([null, undefined, ""])).toBeNull();
  });
});
