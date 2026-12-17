import { describe, expect, it } from "vitest";
import { clock, dayName, designSatDates, frostOf, satChecklist } from "./settingsStore";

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

  describe("My SAT's checklist of dates", () => {
    const listed = ["2026-12-05", "2027-03-06", "2027-05-01"];
    it("ticks every chosen date and marks the nearest Next, until its day is over", () => {
      // Dec 4, noon CST, and Dec 4, 23:30 CST
      for (const iso of ["2026-12-04T18:00:00Z", "2026-12-05T05:30:00Z"]) {
        const c = satChecklist(listed, ["2027-05-01", "2026-12-05"], new Date(iso));
        expect(c.dates).toEqual(listed);
        expect([...c.ticked].sort()).toEqual(["2026-12-05", "2027-05-01"]);
        expect(c.next).toBe("2026-12-05");
        expect(c.fixed.size).toBe(0);
      }
    });

    it("keeps it ticked and fixed on the test day itself, never offered new", () => {
      // Dec 5, 00:30 CST and 23:30 CST
      for (const iso of ["2026-12-05T06:30:00Z", "2026-12-06T05:30:00Z"]) {
        const c = satChecklist(listed, ["2026-12-05", "2027-05-01"], new Date(iso));
        expect(c.next).toBe("2026-12-05");
        expect([...c.fixed]).toEqual(["2026-12-05"]);
        expect(satChecklist(listed, [], new Date(iso)).dates).toEqual(["2027-03-06", "2027-05-01"]);
      }
    });

    it("leaves a passed date out from the next Central day, and the following one is Next", () => {
      // Dec 6, 00:30 CST, then Dec 8
      for (const iso of ["2026-12-06T06:30:00Z", "2026-12-08T18:00:00Z"]) {
        const c = satChecklist(listed, ["2026-12-05", "2027-05-01"], new Date(iso));
        expect(c.dates).toEqual(["2027-03-06", "2027-05-01"]);
        expect(c.next).toBe("2027-05-01");
      }
    });

    it("lists College Board's dates still ahead on the design page, never a guessed one", () => {
      const dates = designSatDates(new Date("2026-12-08T18:00:00Z"));
      expect(dates[0]).toBe("2027-03-06");
      expect(dates).not.toContain("2026-12-05");
      expect(dates).not.toContain("2027-03-13");
    });
  });
});
