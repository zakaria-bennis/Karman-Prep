import { describe, expect, it } from "vitest";
import { meetingOf, meetingSchema, zoomLinkIn } from "./meeting";
import { meetingWords, nextMeeting, onClockOf } from "./meeting-times";

const CHICAGO = "America/Chicago";
const LINK = "https://us02web.zoom.us/j/84031557291";
const m = { url: LINK, days: [1, 3], at: "16:00", minutes: 60, zone: CHICAGO };
const at = (iso: string) => Date.parse(iso);

describe("the link a teacher pastes", () => {
  it("is a real Zoom meeting, alone or inside Zoom's invitation, with only its passcode", () => {
    expect(zoomLinkIn(`${LINK}?pwd=abc.1&from=addon`)).toBe(`${LINK}?pwd=abc.1`);
    expect(zoomLinkIn(`Join Zoom Meeting\n${LINK}\n\nMeeting ID: 840 3155 7291`)).toBe(LINK);
    expect(zoomLinkIn("us02web.zoom.us/j/84031557291")).toBe(LINK);
    expect(zoomLinkIn("https://zoom.us/my/ms.avery")).toBe("https://zoom.us/my/ms.avery");
  });
  it.each([
    "",
    "my class",
    "http://zoom.us/j/84031557291",
    "https://zoom.us",
    "https://zoom.us/pricing",
    "https://zoom.us/j/12",
    "https://us02web.zoom.us/s/84031557291?zak=host",
    "https://zoom.us.example.com/j/84031557291",
    "https://notzoom.us/j/84031557291",
    "https://zoom.us@example.com/j/84031557291",
    "https://example.com/?u=https://zoom.us/j/84031557291",
    "javascript:alert(1)",
  ])("is refused when it is %s", (pasted) => expect(zoomLinkIn(pasted)).toBeNull());
  it("needs a day, a time and a zone, and a broken row shows no button", () => {
    expect(meetingSchema.safeParse({ ...m, days: [] }).success).toBe(false);
    expect(meetingSchema.safeParse({ ...m, at: "25:00" }).success).toBe(false);
    expect(meetingSchema.safeParse({ ...m, zone: "Mars/Base" }).success).toBe(false);
    expect(meetingOf(m)).toEqual(m);
    expect(meetingOf({ ...m, url: "https://example.com" })).toBeNull();
    expect(meetingOf(null)).toBeNull();
  });
});

describe("a class on another clock", () => {
  const now = at("2026-12-30T15:00:00Z");
  it("shows the hour it is there", () => {
    expect(onClockOf(m, CHICAGO, now)).toEqual({ days: [1, 3], at: "16:00" });
    expect(onClockOf(m, "America/New_York", now)).toEqual({ days: [1, 3], at: "17:00" });
  });
  it("moves its days when it is another day there", () => {
    expect(onClockOf({ ...m, days: [0, 6] }, "Asia/Tokyo", now)).toEqual({
      days: [0, 1],
      at: "07:00",
    });
    expect(
      onClockOf({ ...m, days: [0, 3], at: "00:30", zone: "America/New_York" }, CHICAGO, now)
    ).toEqual({ days: [2, 6], at: "23:30" });
  });
});

describe("when a class meets next", () => {
  it("is the next of its days, on the teacher's clock, and on from ten minutes before to its end", () => {
    // Wednesday, December 30, 2026: 4 PM in Chicago is 22:00 UTC
    const wed = at("2026-12-30T22:00:00Z");
    expect(nextMeeting(m, at("2026-12-30T15:00:00Z"))).toMatchObject({ start: wed, on: false });
    expect(nextMeeting(m, at("2026-12-30T21:50:00Z"))).toMatchObject({ start: wed, on: true });
    expect(nextMeeting(m, at("2026-12-30T22:59:00Z"))).toMatchObject({ start: wed, on: true });
    expect(nextMeeting(m, at("2026-12-30T23:00:00Z")).start).toBe(at("2027-01-04T22:00:00Z"));
  });
  it("keeps its hour when the clocks change", () => {
    // Sunday, March 14, 2027: clocks go forward at 2 AM
    expect(nextMeeting(m, at("2027-03-11T00:00:00Z")).start).toBe(at("2027-03-15T21:00:00Z"));
  });
  it("is still on past midnight", () => {
    const late = { ...m, days: [3], at: "23:30" };
    expect(nextMeeting(late, at("2026-12-31T06:15:00Z"))).toMatchObject({ on: true });
  });
  it("comes round once a week for a class of one day", () => {
    const one = { ...m, days: [3] };
    const { start } = nextMeeting(one, at("2026-12-31T00:00:00Z"));
    expect(start).toBe(at("2027-01-06T22:00:00Z"));
    expect(meetingWords(start, at("2026-12-31T00:00:00Z"), CHICAGO)).toBe(
      "Next Wednesday at 4:00 PM"
    );
  });
  it("is said on the reader's clock", () => {
    const now = at("2026-12-30T15:00:00Z");
    const start = at("2026-12-30T22:00:00Z");
    expect(meetingWords(start, now, CHICAGO)).toBe("Today at 4:00 PM");
    expect(meetingWords(start, now, "America/New_York")).toBe("Today at 5:00 PM");
    expect(meetingWords(at("2026-12-31T22:00:00Z"), now, CHICAGO)).toBe("Tomorrow at 4:00 PM");
  });
});
