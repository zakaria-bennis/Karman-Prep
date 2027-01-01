import { describe, expect, it } from "vitest";
import { dateKeyAt } from "./zone-day";

describe("days in a time zone", () => {
  it("is the day there, not the day in UTC", () => {
    expect(dateKeyAt("2026-10-08T01:30:00Z", "America/Chicago")).toBe("2026-10-07");
  });
});
