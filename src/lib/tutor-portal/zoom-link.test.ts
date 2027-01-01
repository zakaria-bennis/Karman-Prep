import { describe, expect, it } from "vitest";
import { zoomMeetingIn } from "./zoom-link";

describe("the meeting link in what was pasted", () => {
  it.each([
    "https://zoom.us/j/12345678901",
    "https://us02web.zoom.us/j/12345678901?pwd=aB3.1",
    "https://my-school.zoom.us/my/pat.lane",
    "https://us02web.zoom.us/s/12345678901",
    "https://us02web.zoom.us/w/12345678901?tk=abc",
    "https://app.zoom.us/wc/12345678901/join",
    "https://us02web.zoom.us/wc/join/12345678901",
    "https://school.zoomgov.com/j/1612345678",
    "https://us02web.zoom.us/meeting/register/tZ0abc-_1",
  ])("keeps %s", (link) => expect(zoomMeetingIn(link)).toBe(link));

  it.each([
    "https://zoom.us",
    "https://zoom.us/",
    "https://us02web.zoom.us/j/",
    "https://us02web.zoom.us/j/123",
    "https://us02web.zoom.us/my/",
    "https://zoom.us/pricing",
    "https://us02web.zoom.us/u/kdAbCdEf",
    "https://meet.google.com/abc-defg-hij",
    "https://zoom.us.example.com/j/12345678901",
    "https://example.com/zoom.us/j/12345678901",
    "https://zoom.us@example.com/j/12345678901",
    "my zoom link",
    "",
  ])("finds none in %s", (link) => expect(zoomMeetingIn(link)).toBeNull());

  it("finds it in a whole invitation, past other links", () => {
    expect(
      zoomMeetingIn(`Pat Lane is inviting you to a scheduled Zoom meeting.
My site: https://example.com/hello
Join Zoom Meeting
https://us02web.zoom.us/j/12345678901?pwd=aB3.1

Meeting ID: 123 4567 8901
Find your local number: https://us02web.zoom.us/u/kdAbCdEf`)
    ).toBe("https://us02web.zoom.us/j/12345678901?pwd=aB3.1");
  });

  it("takes one copied without its https://, or in brackets", () => {
    expect(zoomMeetingIn("us02web.zoom.us/j/12345678901")).toBe(
      "https://us02web.zoom.us/j/12345678901"
    );
    expect(zoomMeetingIn("Join (https://zoom.us/j/12345678901).")).toBe(
      "https://zoom.us/j/12345678901"
    );
  });
});
