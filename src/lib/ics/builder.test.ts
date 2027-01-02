// The invite a family's calendar reads (RFC 5545, and 5546 for a change and a cancel). Made-up people.
import { describe, expect, it } from "vitest";
import { buildBookingIcs } from "./builder";

const input = {
  uid: "b1",
  sequence: 7,
  studentName: "José Ñandú, the é;" + "é".repeat(60),
  tutorName: "Priya Shah",
  start: new Date("2027-01-06T18:00:00Z"),
  end: new Date("2027-01-06T19:00:00Z"),
  meetingUrl: `https://zoom.example/w/1?tk=${"a".repeat(120)}`,
  organizerEmail: "hello@example.com",
  attendeeEmail: "leo@example.com",
};
const lines = (ics: string) => ics.replace(/\r\n /g, "").split("\r\n");

describe.each([
  ["REQUEST", "CONFIRMED"],
  ["CANCEL", "CANCELLED"],
] as const)("a %s", (method, status) => {
  const ics = buildBookingIcs(input, method);

  it("names the event, which change this is, who it is from and who it is for", () => {
    const all = lines(ics);
    for (const line of [
      `METHOD:${method}`,
      "UID:b1",
      "SEQUENCE:7",
      `STATUS:${status}`,
      "DTSTART:20270106T180000Z",
      "DTEND:20270106T190000Z",
    ])
      expect(all).toContain(line);
    expect(all.filter((l) => /^DTSTAMP:\d{8}T\d{6}Z$/.test(l))).toHaveLength(1);
    expect(all.filter((l) => /^ORGANIZER;.*mailto:hello@example\.com$/i.test(l))).toHaveLength(1);
    expect(all.filter((l) => /^ATTENDEE;.*mailto:leo@example\.com$/i.test(l))).toHaveLength(1);
    // the name of a whole calendar would make some programs open a new one for it
    expect(ics).not.toContain("CALNAME");
  });

  it("ends every line as calendars ask, and folds the long ones", () => {
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });
});
