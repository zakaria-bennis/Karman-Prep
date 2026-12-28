import { describe, expect, it } from "vitest";
import { dayToSave } from "./saver";

const T = "2026-11-22";

describe("dayToSave", () => {
  it("offers yesterday when missing it cost the streak: this week's free day was used already", () => {
    // the 18th was missed too, and is the free one
    expect(dayToSave(["2026-11-16", "2026-11-17", "2026-11-19", "2026-11-20"], T)).toBe(
      "2026-11-21"
    );
  });

  it("never spends one on a day the streak forgives by itself", () => {
    expect(dayToSave(["2026-11-19", "2026-11-20"], T)).toBeNull();
    // the last free day was more than a week ago
    const kept = ["2026-11-10", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"];
    expect(
      dayToSave([...kept, "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"], T)
    ).toBeNull();
  });

  it("offers nothing when yesterday counts already", () => {
    expect(dayToSave(["2026-11-20", "2026-11-21"], T)).toBeNull();
    expect(dayToSave(["2026-11-20", "2026-11-21", T], T)).toBeNull();
  });

  it("still offers yesterday once a task is finished today, when it was not free", () => {
    const kept = ["2026-11-16", "2026-11-17", "2026-11-19", "2026-11-20", T];
    expect(dayToSave(kept, T)).toBe("2026-11-21");
    expect(dayToSave(["2026-11-19", "2026-11-20", T], T)).toBeNull();
  });

  it("offers yesterday when the day before it was the free one", () => {
    expect(dayToSave(["2026-11-18", "2026-11-19"], T)).toBe("2026-11-21");
  });

  it("offers nothing when one day would not bring it back", () => {
    expect(dayToSave(["2026-11-18"], T)).toBeNull();
    expect(dayToSave([], T)).toBeNull();
  });
});
