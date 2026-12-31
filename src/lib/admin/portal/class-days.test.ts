import { describe, expect, it } from "vitest";
import { clash, oneDay, planDays } from "./class-days";

const plan = { first: "2027-03-01", weekdays: [1, 3], time: "17:00", count: 18, minutes: 60 };

describe("the days a class meets", () => {
  it("makes 18 days on Mondays and Wednesdays, at 5 PM Central over the clock change", () => {
    const days = planDays(plan)!;
    expect(days).toHaveLength(18);
    expect(days[0]).toEqual({
      start: "2027-03-01T23:00:00.000Z",
      end: "2027-03-02T00:00:00.000Z",
    });
    // the clocks go forward on March 14
    expect(days[4].start).toBe("2027-03-15T22:00:00.000Z");
    expect(days.at(-1)!.start.slice(0, 10)).toBe("2027-04-28");
  });

  it("starts on the first of its weekdays, not on the day typed", () => {
    expect(planDays({ ...plan, first: "2027-03-02" })![0].start.slice(0, 10)).toBe("2027-03-03");
  });

  it("makes nothing from a day, an hour or a weekday that is not there", () => {
    expect(planDays({ ...plan, first: "2027-02-30" })).toBeNull();
    expect(planDays({ ...plan, time: "" })).toBeNull();
    expect(planDays({ ...plan, weekdays: [] })).toBeNull();
  });

  it("finds a day on top of another, and lets one start as the other ends", () => {
    const five = oneDay("2027-03-01", "17:00", 60)!;
    expect(clash([oneDay("2027-03-01", "17:30", 60)!], [five])).not.toBeNull();
    expect(clash([oneDay("2027-03-01", "18:00", 60)!], [five])).toBeNull();
  });
});
