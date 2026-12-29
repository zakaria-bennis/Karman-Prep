// Why a time is taken, in the tutor's words and on the tutor's clock. Invented people.
import { describe, expect, it } from "vitest";
import { clashLine } from "./own-session-clash";
import { weekly } from "./own-session-days";

const zone = "America/New_York";
const now = Date.parse("2027-01-01T00:00:00Z");
const line = (on: string, start: string, end: string, first = on, who = "Chloe Nguyen") =>
  clashLine({ on, start, end, student: "u-chloe" }, who, { first, zone, now });

describe("clashLine", () => {
  it("names who is taught then, and when", () => {
    expect(line("2027-01-07T22:30:00Z", "2027-01-07T22:00:00Z", "2027-01-07T23:00:00Z")).toBe(
      "You teach Chloe Nguyen from 5:00 to 6:00 PM that day. Pick another time."
    );
    expect(
      line(
        "2027-01-07T16:30:00Z",
        "2027-01-07T16:30:00Z",
        "2027-01-07T17:30:00Z",
        undefined,
        "a class"
      )
    ).toBe("You teach a class from 11:30 AM to 12:30 PM that day. Pick another time.");
  });

  it("names the week that doesn't fit, by the clock on the wall after the clocks change", () => {
    const [first, , later] = weekly("2027-03-04T23:00:00Z", 3, zone);
    expect(later).toBe("2027-03-18T22:00:00.000Z");
    expect(line(later, "2027-03-18T22:30:00Z", "2027-03-18T23:30:00Z", first)).toBe(
      "Not every week is free. You teach Chloe Nguyen on Thursday, March 18, from 6:30 to 7:30 PM. Pick another time."
    );
  });

  it("names the day when a session runs past midnight into the day picked", () => {
    // 12:15 AM on Friday, into one that began at 11:30 PM on Thursday
    expect(line("2027-01-08T05:15:00Z", "2027-01-08T04:30:00Z", "2027-01-08T05:30:00Z")).toBe(
      "You teach Chloe Nguyen on Thursday, January 7, from 11:30 PM to 12:30 AM. Pick another time."
    );
  });

  it("speaks of a session already held as past", () => {
    expect(line("2026-12-30T22:00:00Z", "2026-12-30T22:00:00Z", "2026-12-30T23:00:00Z")).toMatch(
      /^You taught Chloe Nguyen/
    );
  });
});
