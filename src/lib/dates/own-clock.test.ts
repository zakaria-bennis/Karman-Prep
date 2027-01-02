import { describe, expect, it } from "vitest";
import { dayStart, keyOf } from "./calendar-days";
import { clockIn, DEVICE_CLOCK } from "./own-clock";

const said = (d: Date) =>
  `${keyOf(d)} ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;

describe("a moment on its owner's own clock", () => {
  it("reads the day and time of the zone, wherever it runs", () => {
    const evening = "2027-01-06T02:30:00Z";
    expect(said(clockIn("America/Los_Angeles").at(evening))).toBe("2027-01-05 6:30 PM");
    expect(said(clockIn("Asia/Kolkata").at(evening))).toBe("2027-01-06 8:00 AM");
  });

  it("knows the true moment of a day's midnight there, on both sides of a clock change", () => {
    const { moment } = clockIn("America/New_York");
    expect(new Date(moment(dayStart("2027-01-06"))).toISOString()).toBe("2027-01-06T05:00:00.000Z");
    expect(new Date(moment(dayStart("2027-07-06"))).toISOString()).toBe("2027-07-06T04:00:00.000Z");
    expect(new Date(moment(dayStart("2027-03-14"))).toISOString()).toBe("2027-03-14T05:00:00.000Z");
    expect(new Date(moment(dayStart("2027-03-15"))).toISOString()).toBe("2027-03-15T04:00:00.000Z");
  });

  it("agrees with the device where the device is in that zone", () => {
    const here = clockIn(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const at = "2027-05-09T17:45:00Z";
    expect(here.at(at).getTime()).toBe(DEVICE_CLOCK.at(at).getTime());
    expect(here.moment(dayStart("2027-05-09"))).toBe(DEVICE_CLOCK.moment(dayStart("2027-05-09")));
  });
});
