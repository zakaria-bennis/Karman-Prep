import { describe, expect, it } from "vitest";
import { centralDay, endOfCentralDay, testDateOpen } from "./test-day";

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

  it("refuses a day that is not YYYY-MM-DD", () => {
    expect(() => endOfCentralDay("Dec 28")).toThrow();
  });
});
