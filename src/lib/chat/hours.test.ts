import { expect, it } from "vitest";
import { tutorBack } from "./hours";

const back = (now: string) => tutorBack(new Date(now)).toISOString();

it("is the next 9 AM Central", () => {
  // 9:30 PM, 1:42 AM and 8:59 AM
  expect(back("2027-01-01T03:30:20Z")).toBe("2027-01-01T15:00:00.000Z");
  expect(back("2027-01-01T07:42:00Z")).toBe("2027-01-01T15:00:00.000Z");
  expect(back("2027-01-01T14:59:59Z")).toBe("2027-01-01T15:00:00.000Z");
  // in summer
  expect(back("2027-07-01T05:00:00Z")).toBe("2027-07-01T14:00:00.000Z");
});

it("is right on the nights the clocks change", () => {
  expect(back("2027-03-14T04:00:00Z")).toBe("2027-03-14T14:00:00.000Z");
  expect(back("2027-11-07T03:00:00Z")).toBe("2027-11-07T15:00:00.000Z");
});
