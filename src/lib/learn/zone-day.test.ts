import { describe, expect, it } from "vitest";
import { dateKeyAt, resolveCalendarTimeZone } from "./zone-day";

describe("days in a time zone", () => {
  it("uses an IANA account zone or an explicit device/UTC fallback", () => {
    expect(resolveCalendarTimeZone("America/Chicago", "Europe/London")).toBe("America/Chicago");
    expect(resolveCalendarTimeZone("bad-zone", "Europe/London")).toBe("Europe/London");
    expect(resolveCalendarTimeZone(null)).toBe("UTC");
    expect(dateKeyAt("2026-10-08T01:30:00Z", "America/Chicago")).toBe("2026-10-07");
  });
});
