import { describe, expect, it } from "vitest";
import { slotWords } from "@/lib/admin/portal/slot";
import { callDays, callTimes, centralSlot, isCallTime, sayCall as said } from "./times";

const sayCall = (...a: Parameters<typeof said>) => said(...a).replace(/\u00a0/g, " ");
const at = (iso: string) => Date.parse(iso);
const LINE = "We'll call you at {time} on {day}.";

describe("the hours", () => {
  const times = callTimes("2027-03-01");
  it("are 10 am to 8:30 pm Central, so the last ends before 9, from tomorrow, every day", () => {
    expect(times[0]).toBe(at("2027-03-02T10:00:00-06:00"));
    expect(times[42]).toBe(at("2027-03-02T20:30:00-06:00"));
    expect(times[43]).toBe(at("2027-03-03T10:00:00-06:00"));
    expect(times).toHaveLength(30 * 43);
  });
  it("stay 10 to 9 over both clock changes", () => {
    // Sunday 14 March 2027 the clocks go forward, Sunday 7 November 2027 back
    expect(times).toContain(at("2027-03-13T10:00:00-06:00"));
    expect(times).toContain(at("2027-03-14T10:00:00-05:00"));
    expect(times).toContain(at("2027-03-14T20:30:00-05:00"));
    expect(times).not.toContain(at("2027-03-14T20:45:00-05:00"));
    const fall = callTimes("2027-11-05");
    expect(fall).toContain(at("2027-11-06T10:00:00-05:00"));
    expect(fall).toContain(at("2027-11-07T10:00:00-06:00"));
    expect(fall).not.toContain(at("2027-11-07T21:00:00-06:00"));
  });
  it("never include today, whatever day it already is in UTC", () => {
    // 9 pm Central on March 1, which is March 2 in UTC
    const now = new Date("2027-03-02T03:00:00Z");
    expect(isCallTime(at("2027-03-01T20:45:00-06:00"), now)).toBe(false);
    expect(isCallTime(at("2027-03-02T10:00:00-06:00"), now)).toBe(true);
    expect(isCallTime(at("2027-03-02T10:05:00-06:00"), now)).toBe(false);
    expect(isCallTime(at("2027-04-01T10:00:00-05:00"), now)).toBe(false);
  });
});

describe("in the family's own time zone", () => {
  it("never breaks a line inside the time or the date", () => {
    const seven = at("2027-03-05T19:00:00-06:00");
    expect(said("{day}, {time}", seven, "America/Chicago")).toBe("Friday, March\u00a05, 7\u00a0pm");
  });
  it("says the time there and never names the zone", () => {
    const seven = at("2027-03-05T19:00:00-06:00");
    expect(sayCall(LINE, seven, "America/Chicago")).toBe(
      "We'll call you at 7 pm on Friday, March 5."
    );
    expect(sayCall(LINE, seven, "America/New_York")).toContain("8 pm on Friday");
    expect(sayCall(LINE, seven, "America/Los_Angeles")).toContain("5 pm on Friday");
    expect(sayCall(LINE, seven, "Asia/Kolkata")).toContain("6:30 am on Saturday");
  });
  it("is Central, and says so, when the browser gave no zone", () => {
    const seven = at("2027-03-05T19:00:00-06:00");
    expect(sayCall(LINE, seven, "")).toBe(
      "We'll call you at 7 pm Central Time on Friday, March 5."
    );
  });
  it("follows a zone that changes its clocks on another day, or never", () => {
    // between the American change (14 March) and the British one (28 March), London is five hours ahead
    const ten = at("2027-03-15T10:00:00-05:00");
    expect(sayCall("{time}", ten, "Europe/London")).toMatch(/^3 pm$/);
    expect(sayCall("{time}", ten, "America/Phoenix")).toMatch(/^8 am$/);
    expect(sayCall("{time}", at("2027-03-12T10:00:00-06:00"), "America/Phoenix")).toMatch(/^9 am$/);
  });
  it("puts each time under the family's day, not Central's", () => {
    const [first, second] = callDays(callTimes("2027-03-01"), [], "Europe/London");
    // 4 pm to midnight, then the rest of Central's evening is London's next day
    expect([first.key, first.open.length]).toEqual(["2027-03-02", 32]);
    expect(second.key).toBe("2027-03-03");
    expect(second.open[0]).toBe(at("2027-03-03T00:00:00Z"));
  });
});

it("a taken call takes the times that would run into it, and a full day stays, empty", () => {
  const times = callTimes("2027-03-01");
  const taken = at("2027-03-02T12:00:00-06:00");
  const [day] = callDays(times, [taken], "America/Chicago");
  expect(day.open).toHaveLength(40);
  const [full, next] = callDays(times, times.slice(0, 43), "America/Chicago");
  expect([full.open.length, next.open.length]).toEqual([0, 43]);
});

it("is kept for the founder's pages in the words they read", () => {
  const noon = at("2027-07-05T12:15:00-05:00");
  expect(centralSlot(noon)).toBe("2027-07-05 12:15 pm");
  expect(slotWords(centralSlot(noon), 0)?.at).toBe(noon);
});
