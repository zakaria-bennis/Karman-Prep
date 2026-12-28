import { describe, expect, it } from "vitest";
import { DEFAULT_TIME_ZONE, insideChangeWindow, joinOpen, safeTimeZone, whenOf } from "./calendar";

// Sunday, Nov 8 2026, 2:15 PM in Chicago.
const NOW = Date.parse("2026-11-08T20:15:00Z");

describe("a student's live sessions", () => {
  it("says when a session is where the student is", () => {
    // a Sunday at 5 pm Central is Monday in Dhaka
    expect(whenOf("2027-01-03T23:00:00Z", "America/Chicago")).toEqual({
      month: "Jan",
      date: "3",
      at: "Sunday, 5:00 PM",
      full: "Sunday, January 3, 5:00 PM",
    });
    expect(whenOf("2027-01-03T23:00:00Z", "Asia/Dhaka")).toMatchObject({
      date: "4",
      at: "Monday, 5:00 AM",
    });
  });

  it("falls back to Central time for a missing or broken zone", () => {
    expect(safeTimeZone(null)).toBe(DEFAULT_TIME_ZONE);
    expect(safeTimeZone("Not/A_Zone")).toBe(DEFAULT_TIME_ZONE);
    expect(safeTimeZone("Europe/Paris")).toBe("Europe/Paris");
  });

  it("knows the 24-hour change window", () => {
    expect(insideChangeWindow("2026-11-09T19:00:00Z", NOW)).toBe(true);
    expect(insideChangeWindow("2026-11-09T21:00:00Z", NOW)).toBe(false);
  });
});

describe("joinOpen", () => {
  const start = "2026-11-08T18:00:00Z";
  const end = "2026-11-08T19:00:00Z";
  const at = (iso: string) => Date.parse(iso);

  it("opens 30 minutes before the start and closes at the end", () => {
    expect(joinOpen(start, end, at("2026-11-08T17:29:00Z"))).toBe(false);
    expect(joinOpen(start, end, at("2026-11-08T17:30:00Z"))).toBe(true);
    expect(joinOpen(start, end, at("2026-11-08T18:45:00Z"))).toBe(true);
    expect(joinOpen(start, end, at("2026-11-08T19:00:00Z"))).toBe(false);
  });

  it("stays closed for unreadable times", () => {
    expect(joinOpen("soon", end, at(start))).toBe(false);
  });
});
