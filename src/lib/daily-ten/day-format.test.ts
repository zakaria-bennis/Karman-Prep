import { describe, expect, it } from "vitest";
import { dayKey } from "@/lib/student/streak";
import { dayKeyIn, safeTimeZone } from "./day";
import { dayFormat } from "./day-format";

describe("the day a moment falls on", () => {
  it("follows each zone, asked in turn, and its clock change", () => {
    const late = "2026-12-31T04:30:00Z";
    for (let i = 0; i < 2; i++) {
      expect(dayKey(late)).toBe("2026-12-30");
      expect(dayKey(late, "Asia/Tokyo")).toBe("2026-12-31");
      expect(dayKeyIn(new Date(late), "America/New_York")).toBe("2026-12-30");
      expect(dayKeyIn(new Date(late), "Europe/Paris")).toBe("2026-12-31");
    }
    // Central is five hours behind before the change and six after
    expect(dayKey("2026-10-31T05:30:00Z")).toBe("2026-10-31");
    expect(dayKey("2026-11-02T05:30:00Z")).toBe("2026-11-01");
  });
  it("refuses a zone that is not one, each time it is asked", () => {
    for (let i = 0; i < 2; i++) {
      expect(() => dayFormat("Mars/Olympus")).toThrow(RangeError);
      expect(safeTimeZone("Mars/Olympus")).toBe("America/Chicago");
      expect(dayKeyIn(new Date("2026-12-31T04:30:00Z"), "Mars/Olympus")).toBe("2026-12-30");
    }
  });
  it("makes one formatter for a zone and keeps it", () => {
    expect(dayFormat("Pacific/Auckland")).toBe(dayFormat("Pacific/Auckland"));
    expect(dayFormat("Pacific/Auckland")).not.toBe(dayFormat("America/Chicago"));
  });
});
