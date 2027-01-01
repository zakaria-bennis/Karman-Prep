import { describe, expect, it } from "vitest";
import { day, ticks, when } from "./ui";

describe("chart ticks", () => {
  it("always reaches the largest value, so no bar or line is drawn past the chart", () => {
    for (const max of [1, 3, 7, 9, 11, 26, 99, 101, 1234, 48_750, 999_999]) {
      const t = ticks(max);
      expect(t[0]).toBe(0);
      expect(t[t.length - 1]).toBeGreaterThanOrEqual(max);
      expect(t.length).toBeLessThanOrEqual(5);
    }
  });

  it("is a single zero when there is nothing", () => {
    expect(ticks(0)).toEqual([0]);
  });
});

describe("a date far away", () => {
  it("says its year, and a near one does not", () => {
    const now = Date.parse("2027-01-01T18:00:00Z");
    expect(day("2026-12-28", now)).toBe("Mon, Dec 28");
    expect(day("2026-03-29", now)).toBe("Sun, Mar 29, 2026");
    expect(when("2026-03-29T18:00:00Z", now)).toBe("Mar 29, 2026");
    expect(when("2026-11-24T18:00:00Z", now)).toBe("Nov 24");
  });
});
