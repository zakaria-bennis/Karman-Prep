import { describe, expect, it } from "vitest";
import { MOST_WEEKS, weekly, weeksUntil } from "./own-session-days";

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
    expect(weeksUntil("2027-03-20T18:00:00Z", "2027-03-13")).toBe(1);
    expect(weeksUntil("2027-01-01T18:00:00Z", "2028-03-11")).toBe(MOST_WEEKS);
    expect(weeksUntil("2027-01-01T18:00:00Z", null)).toBe(8);
    expect(weekly("2027-01-01T18:00:00.000Z", 99, "UTC")).toHaveLength(MOST_WEEKS);
  });
});
