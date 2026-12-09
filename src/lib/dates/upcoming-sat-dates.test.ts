import { describe, expect, it } from "vitest";
import { upcomingSatDates } from "./upcoming-sat-dates";

describe("upcomingSatDates", () => {
  const dates = upcomingSatDates(
    ["2027-03-13", "2027-10-02", "2027-08-28"],
    new Date("2026-11-25T18:00:00Z")
  );

  it("lists College Board's dates still ahead, in order, each once", () => {
    expect(dates.slice(0, 9)).toEqual([
      "2026-12-05",
      "2027-03-06",
      "2027-05-01",
      "2027-06-05",
      "2027-08-28",
      "2027-09-18",
      "2027-10-09",
      "2027-11-06",
      "2027-12-04",
    ]);
  });

  it("leaves out the two dates that were once guessed a week off", () => {
    expect(dates).not.toContain("2027-03-13");
    expect(dates).not.toContain("2027-10-02");
  });

  it("drops a date from midnight Central on its own day, and every date that has passed", () => {
    // Dec 4, 23:30 CST: Dec 5 is still ahead
    expect(upcomingSatDates([], new Date("2026-12-05T05:30:00Z"))[0]).toBe("2026-12-05");
    // Dec 5, 00:30 CST (the test day): gone
    expect(upcomingSatDates([], new Date("2026-12-05T06:30:00Z"))[0]).toBe("2027-03-06");
    // Dec 8: long gone, and a past date from the table stays out too
    expect(upcomingSatDates(["2026-12-05"], new Date("2026-12-08T18:00:00Z"))).not.toContain(
      "2026-12-05"
    );
  });
});
