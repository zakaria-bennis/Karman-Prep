import { describe, expect, it } from "vitest";
import { MOST_WEEKS, movedRow, weekly, weeksBetween, weeksUntil } from "./own-session-days";

describe("a weekly session's days", () => {
  it("keeps the same time on the tutor's wall when the clocks change", () => {
    // 7 PM in Los Angeles, across March 14, 2027
    expect(weekly("2027-03-11T03:00:00.000Z", 2, "America/Los_Angeles")).toEqual([
      "2027-03-11T03:00:00.000Z",
      "2027-03-18T02:00:00.000Z",
    ]);
    expect(weekly("2027-01-05T18:30:00.000Z", 3, "America/New_York")).toEqual([
      "2027-01-05T18:30:00.000Z",
      "2027-01-12T18:30:00.000Z",
      "2027-01-19T18:30:00.000Z",
    ]);
  });

  it("stops before the SAT, and never runs on too long", () => {
    expect(weeksUntil("2027-02-20T18:00:00Z", "2027-03-13")).toBe(4);
    expect(weeksUntil("2027-03-12T18:00:00Z", "2027-03-13")).toBe(1);
    // begun after it, the date ends nothing
    expect(weeksUntil("2027-03-20T18:00:00Z", "2027-03-13")).toBe(8);
    expect(weeksUntil("2027-01-01T18:00:00Z", "2028-03-11")).toBe(MOST_WEEKS);
    expect(weeksUntil("2027-01-01T18:00:00Z", null)).toBe(8);
    expect(weekly("2027-01-01T18:00:00.000Z", 99, "UTC")).toHaveLength(MOST_WEEKS);
  });
});

describe("moving a weekly row", () => {
  const zone = "America/New_York";
  // 6 PM, weekly, across March 14, 2027
  const row = weekly("2027-03-03T23:00:00.000Z", 4, zone).map((start, id) => ({ id, start }));

  it("takes every later week to the new day, at one time on the wall", () => {
    expect(movedRow(row, row[1].start, "2027-03-12T00:30:00.000Z", zone)).toEqual([
      { of: row[1], to: "2027-03-12T00:30:00.000Z" }, // 7:30 PM
      { of: row[2], to: "2027-03-18T23:30:00.000Z" },
      { of: row[3], to: "2027-03-25T23:30:00.000Z" },
    ]);
  });

  it("keeps the week the clocks go forward over the hour, an hour later on the wall that day alone", () => {
    // 2:30 AM on Sundays; March 14, 2027 has none, so it is 3:30 AM
    const night = weekly("2027-03-07T08:30:00.000Z", 3, "America/Chicago").map((start) => ({
      start,
    }));
    expect(night.map((n) => n.start)).toEqual([
      "2027-03-07T08:30:00.000Z",
      "2027-03-14T08:30:00.000Z",
      "2027-03-21T07:30:00.000Z",
    ]);
    const all = (from: number) =>
      movedRow(night, night[from].start, night[from].start, "America/Chicago").map((m) => m.of);
    expect(all(0)).toEqual(night);
    expect(all(1)).toEqual(night.slice(1));
  });

  it("leaves out one on another day or hour, and keeps the gap of a canceled week", () => {
    const other = { id: 9, start: "2027-03-12T23:00:00.000Z" };
    const moved = movedRow([row[0], other, row[2]], row[0].start, "2027-03-04T23:00:00.000Z", zone);
    expect(moved.map((m) => m.to)).toEqual([
      "2027-03-04T23:00:00.000Z",
      "2027-03-18T22:00:00.000Z",
    ]);
    expect(weeksBetween(row[0].start, "2027-03-11T00:00:00.000Z", zone)).toBeNull();
  });
});
