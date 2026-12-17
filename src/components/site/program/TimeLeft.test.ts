import { describe, expect, it } from "vitest";
import { endOfCentralDay } from "@/lib/dates/test-day";
import { left } from "./TimeLeft";

// The countdown counts to the server's moment (midnight Central after the close day), so every visitor
// sees the same time left, whatever their own time zone.
describe("the registration countdown", () => {
  const until = endOfCentralDay("2026-12-28").toISOString();
  it("counts to midnight Central at the end of the close day", () => {
    // Dec 28, 23:30 CST: thirty minutes left
    expect(left(until, Date.parse("2026-12-29T05:30:00Z"))).toEqual([0, 0, 30, 0]);
    // Dec 27, noon CST: one day and twelve hours
    expect(left(until, Date.parse("2026-12-27T18:00:00Z"))).toEqual([1, 12, 0, 0]);
  });
  it("stops at zero once registration has closed", () => {
    // Dec 29, 00:30 CST
    expect(left(until, Date.parse("2026-12-29T06:30:00Z"))).toEqual([0, 0, 0, 0]);
  });
});
