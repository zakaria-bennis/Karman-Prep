import { expect, it } from "vitest";
import { standOf } from "./stand";

const END = "2027-01-04T23:00:00Z";
const at = (hours: number) => Date.parse(END) + hours * 3_600_000;
const none = { checking: false, notHeld: false };

it("says nothing of a class that is not over", () => {
  expect(standOf({ end: END, held: false }, undefined, at(-0.1))).toBeNull();
});

it("a class found held is held, whatever else is said", () => {
  expect(standOf({ end: END, held: true }, { ...none, checking: true }, at(1))).toBe("held");
});

it("says that an admin is checking it, and what they said", () => {
  expect(standOf({ end: END, held: false }, { ...none, checking: true }, at(5))).toBe("checking");
  expect(standOf({ end: END, held: false }, { ...none, notHeld: true }, at(5))).toBe("not_held");
});

it("waits for Zoom's record for a while, and then says there is none", () => {
  expect(standOf({ end: END, held: false }, undefined, at(3))).toBe("waiting");
  expect(standOf({ end: END, held: false }, none, at(3))).toBe("waiting");
  expect(standOf({ end: END, held: false }, undefined, at(30))).toBe("unknown");
});
