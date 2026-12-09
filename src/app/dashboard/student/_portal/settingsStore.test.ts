import { describe, expect, it } from "vitest";
import {
  PASSED_DATE_LINE,
  clock,
  dayName,
  designSatDates,
  frostOf,
  satChoices,
} from "./settingsStore";

describe("settings", () => {
  it("keeps the portal's own frost at the default see-through setting", () => {
    expect(frostOf(57)).toBe(0.7);
    expect(frostOf(0)).toBe(1.5);
    expect(frostOf(100)).toBe(0.1);
  });

  it("says a time of day in words", () => {
    expect(clock(1200)).toBe("8:00 PM");
    expect(clock(960)).toBe("4:00 PM");
    expect(clock(0)).toBe("12:00 AM");
    expect(clock(750)).toBe("12:30 PM");
  });

  it("names a day without shifting it by a time zone", () => {
    expect(dayName("2026-12-05")).toBe("December 5, 2026");
  });

  describe("the Test date picker", () => {
    const listed = ["2026-12-05", "2027-03-06", "2027-05-01"];
    it("keeps a saved date through the day before, until midnight Central", () => {
      // Dec 4, noon CST, and Dec 4, 23:30 CST
      for (const iso of ["2026-12-04T18:00:00Z", "2026-12-05T05:30:00Z"]) {
        const c = satChoices(listed, "2026-12-05", new Date(iso));
        expect(c.picked).toBe("2026-12-05");
        expect(c.dates).toEqual(listed);
        expect(c.passed).toBe(false);
      }
    });

    it("leaves out a saved date from the test day on, with nothing picked", () => {
      // Dec 5, 00:30 CST (the test day), then Dec 8
      for (const iso of ["2026-12-05T06:30:00Z", "2026-12-08T18:00:00Z"]) {
        const c = satChoices(listed, "2026-12-05", new Date(iso));
        expect(c.picked).toBeNull();
        expect(c.dates).toEqual(["2027-03-06", "2027-05-01"]);
        expect(c.passed).toBe(true);
      }
    });

    it("keeps a saved date still ahead in view when the list lacks it", () => {
      const c = satChoices(["2027-05-01"], "2027-03-06", new Date("2026-12-08T18:00:00Z"));
      expect(c.dates).toEqual(["2027-03-06", "2027-05-01"]);
    });

    it("shows no line for a passed date until the founder's words are in", () => {
      expect(PASSED_DATE_LINE).toBeNull();
    });

    it("lists College Board's dates still ahead on the design page, never a guessed one", () => {
      const dates = designSatDates(new Date("2026-12-08T18:00:00Z"));
      expect(dates[0]).toBe("2027-03-06");
      expect(dates).not.toContain("2026-12-05");
      expect(dates).not.toContain("2027-03-13");
    });
  });
});
