import { describe, expect, it } from "vitest";
import { dayKey, keepsStreak, streaks } from "./streak";

const days = (...keys: string[]) => keys;

describe("study streak", () => {
  it("is zero with no practice", () => {
    expect(streaks([], "2026-11-08")).toEqual({ current: 0, longest: 0 });
  });

  it("counts days in a row, and today without practice yet doesn't break it", () => {
    const d = days("2026-11-05", "2026-11-06", "2026-11-07");
    expect(streaks(d, "2026-11-08").current).toBe(3);
    expect(streaks([...d, "2026-11-08"], "2026-11-08").current).toBe(4);
  });

  it("forgives one rest day a week, not two", () => {
    const oneRest = days("2026-11-03", "2026-11-04", "2026-11-06", "2026-11-07", "2026-11-08");
    expect(streaks(oneRest, "2026-11-08").current).toBe(5);
    const twoRests = days("2026-11-02", "2026-11-04", "2026-11-06", "2026-11-07", "2026-11-08");
    expect(streaks(twoRests, "2026-11-08").current).toBe(4);
  });

  it("ends after two missed days in a row", () => {
    expect(streaks(days("2026-11-01", "2026-11-02"), "2026-11-08").current).toBe(0);
  });

  it("keeps the longest streak", () => {
    const d = days("2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", "2026-11-08");
    expect(streaks(d, "2026-11-08")).toEqual({ current: 1, longest: 4 });
  });

  it("reads days in Central time", () => {
    expect(dayKey("2026-11-08T03:00:00Z")).toBe("2026-11-07");
  });
});

describe("what keeps the streak", () => {
  it("is any finished task", () => {
    for (const what of ["daily", "challenge", "set", "exam"] as const)
      expect(keepsStreak(what, 2)).toBe(true);
    for (const what of ["trial", "review"] as const) expect(keepsStreak(what, 5)).toBe(true);
  });

  it("is never a handful of quick questions (founder, 2026-12-23)", () => {
    for (const what of ["trial", "review"] as const) expect(keepsStreak(what, 3)).toBe(false);
    // three misses close an endless run, so none counts
    expect(keepsStreak("endless", 40)).toBe(false);
    expect(keepsStreak("strategy", 5)).toBe(false);
  });
});
