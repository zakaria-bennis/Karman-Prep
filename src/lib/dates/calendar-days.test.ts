// Calendar-day steps hold across both daylight-saving changes, in Central and in a zone with none
// (Tokyo), so a version that steps by 24 hours of this machine's clock cannot pass.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDayKey, addDays, dayStart, daysBetween } from "./calendar-days";

const key = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

describe.each(["America/Chicago", "Asia/Tokyo"])("in %s", (zone) => {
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
});
