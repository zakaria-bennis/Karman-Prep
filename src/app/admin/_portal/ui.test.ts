import { describe, expect, it } from "vitest";
import { ticks } from "./ui";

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
