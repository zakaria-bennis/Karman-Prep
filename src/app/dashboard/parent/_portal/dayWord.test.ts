// The parent portal's day words count calendar days, never 24-hour steps: across a daylight-saving
// change a day is 23 or 25 hours, and a floor of the hours named it wrongly (review of PR 480).
// Run in Central, east and west of it, and in Tokyo (no daylight saving).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dayWord } from "./bits";

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

describe.each(["America/Chicago", "America/New_York", "America/Los_Angeles", "Asia/Tokyo"])(
  "in %s",
  (zone) => {
    const was = process.env.TZ;
    beforeAll(() => void (process.env.TZ = zone));
    afterAll(() => void (process.env.TZ = was));

    it("names yesterday across the spring change (Mar 14, 2027)", () => {
      // Mar 14 is 23 hours long: a floor of the hours called Mar 15 "Today"
      const now = local(2027, 3, 14, 9).getTime();
      expect(dayWord(local(2027, 3, 15, 9).toISOString(), now)).toBe("Tomorrow");
      expect(dayWord(local(2027, 3, 14, 23).toISOString(), now)).toBe("Today");
      expect(dayWord(local(2027, 3, 13, 9).toISOString(), now)).toBe("Yesterday");
    });

    it("names yesterday and the weekday across the fall change (Nov 7, 2027)", () => {
      // Nov 7 is 25 hours long: a floor of the hours called Nov 7 two days back, a date
      const now = local(2027, 11, 8, 0, 10).getTime();
      expect(dayWord(local(2027, 11, 7, 0, 5).toISOString(), now)).toBe("Yesterday");
      expect(dayWord(local(2027, 11, 10, 12).toISOString(), now)).toBe("Wednesday");
      expect(dayWord(local(2027, 11, 8, 23, 59).toISOString(), now)).toBe("Today");
    });

    it("says the date a week or more away", () => {
      const now = local(2027, 3, 10, 8).getTime();
      expect(dayWord(local(2027, 3, 17, 8).toISOString(), now)).toBe("Mar 17");
    });
  }
);
