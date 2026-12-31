// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { browserOf, ownKey } from "./browserKeys";
import { markTourDone, tourDone } from "./tour/tourStore";

afterEach(() => {
  browserOf(null);
  localStorage.clear();
});

it("keeps each student's memory apart on a shared computer", () => {
  browserOf("student-a");
  localStorage.setItem(ownKey("place"), "a's place");
  browserOf("student-b");
  expect(localStorage.getItem(ownKey("place"))).toBeNull();
  browserOf("student-a");
  expect(localStorage.getItem(ownKey("place"))).toBe("a's place");
});

it("gives what was kept before to the first student who comes, once", () => {
  localStorage.setItem("place", "old");
  browserOf("student-a");
  expect(localStorage.getItem(ownKey("place"))).toBe("old");
  browserOf("student-b");
  expect(localStorage.getItem(ownKey("place"))).toBeNull();
});

it("marks the tour seen under the student who saw it", () => {
  browserOf("student-a");
  markTourDone();
  expect(tourDone()).toBe(true);
  expect(localStorage.getItem("kp:tour-done:student-a")).toBe("1");
});
