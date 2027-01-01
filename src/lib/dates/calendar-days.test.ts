// Calendar-day steps hold across both daylight-saving changes, in Central, east of it (New York) and
// west of it (Los Angeles), and in a zone with none (Tokyo), so a version that steps by 24 hours of
// this machine's clock cannot pass.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { addDayKey, addDays, dayAhead, dayStart, daysBetween, keyOf } from "./calendar-days";

const key = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

describe.each(["America/Chicago", "America/New_York", "America/Los_Angeles", "Asia/Tokyo"])(
  "in %s",
  (zone) => {
    const was = process.env.TZ;
    beforeAll(() => void (process.env.TZ = zone));
    afterAll(() => void (process.env.TZ = was));

    it("steps across the spring change (2027-03-14) to the right date, at midnight", () => {
      expect(key(addDays(dayStart("2027-03-13"), 1))).toBe("2027-03-14");
      expect(key(addDays(dayStart("2027-03-20"), -19))).toBe("2027-03-01");
      expect(addDays(dayStart("2027-03-20"), -19).getHours()).toBe(0);
      expect(daysBetween(dayStart("2027-03-01"), dayStart("2027-03-20"))).toBe(19);
    });

    it("steps across the fall changes (2026-11-01, 2027-11-07)", () => {
      expect(key(addDays(dayStart("2026-10-31"), 1))).toBe("2026-11-01");
      expect(key(addDays(dayStart("2026-11-01"), 1))).toBe("2026-11-02");
      expect(key(addDays(dayStart("2027-11-10"), -7))).toBe("2027-11-03");
      expect(daysBetween(dayStart("2027-11-10"), dayStart("2027-11-03"))).toBe(-7);
      expect(daysBetween(dayStart("2026-10-25"), dayStart("2026-11-08"))).toBe(14);
    });

    it("steps day keys the same way", () => {
      expect(addDayKey("2027-03-20", -19)).toBe("2027-03-01");
      expect(addDayKey("2026-10-31", 2)).toBe("2026-11-02");
      expect(addDayKey("2027-02-28", 1)).toBe("2027-03-01");
    });

    it("tomorrow is the next date, minutes before or after midnight on the nights the clocks change", () => {
      for (const [y, m, d] of [
        [2026, 9, 31],
        [2026, 10, 1],
        [2027, 2, 13],
        [2027, 2, 14],
      ])
        for (const [h, min] of [
          [0, 10],
          [23, 50],
        ]) {
          vi.useFakeTimers({ toFake: ["Date"], now: new Date(y, m, d, h, min) });
          const next = key(new Date(y, m, d + 1));
          expect(dayAhead(1)).toBe(next);
          vi.useRealTimers();
        }
    });

    it("names a day by its own date, at both ends of it", () => {
      expect(keyOf(dayStart("2027-03-14"))).toBe("2027-03-14");
      expect(keyOf(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
    });

    it("counts from the day, not the minute: the edges of midnight", () => {
      const lateOct31 = new Date(2026, 9, 31, 23, 59);
      expect(key(addDays(lateOct31, 1))).toBe("2026-11-01");
      expect(addDays(lateOct31, 1).getHours()).toBe(0);
      expect(key(addDays(new Date(2026, 10, 1, 0, 0), -1))).toBe("2026-10-31");
      expect(daysBetween(new Date(2026, 10, 1, 0, 0), new Date(2026, 10, 1, 23, 59))).toBe(0);
      expect(daysBetween(new Date(2026, 9, 31, 23, 59), new Date(2026, 10, 1, 0, 1))).toBe(1);
      expect(daysBetween(new Date(2027, 2, 13, 23, 59), new Date(2027, 2, 14, 0, 0))).toBe(1);
      expect(addDayKey("2026-12-31", 1)).toBe("2027-01-01");
    });
  }
);
