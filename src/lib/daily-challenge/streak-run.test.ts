import { describe, expect, it } from "vitest";
import { challengeRun } from "./streak-run";

describe("the challenge streak", () => {
  it("counts today's answer in the evening, when the challenge's day is already tomorrow's date", () => {
    // 6:18 pm in Chicago on December 1 is 00:18 UTC on December 2: the answer is filed under the 2nd
    const evening = new Date("2026-12-02T00:18:00Z");
    expect(challengeRun(["2026-12-02"], [], evening)).toEqual({ current: 1, longest: 1 });
  });

  it("carries a run across days and a saved day", () => {
    const now = new Date("2026-12-04T15:00:00Z");
    expect(
      challengeRun(["2026-12-01", "2026-12-02", "2026-12-04"], ["2026-12-03"], now).current
    ).toBe(4);
  });

  it("is nothing before the first answer", () => {
    expect(challengeRun([], [], new Date("2026-12-02T00:18:00Z"))).toEqual({
      current: 0,
      longest: 0,
    });
  });
});
