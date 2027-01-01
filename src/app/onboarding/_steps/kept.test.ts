// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";
import { forgetKept, forgetOnDevice, keep, readKept, type Kept } from "./kept";

const answers = { step: 3, role: "student", score: "1210" } as Kept;
/** A closed tab: what it kept is gone, the device's own is not. */
const closeTab = () => sessionStorage.clear();
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

it("a closed tab opens where it was left, for the account that left it and for no other", () => {
  keep("user_1", answers);
  closeTab();
  expect(readKept("user_1")).toEqual(answers);
  expect(readKept("user_2")).toBeNull();
  expect(readKept(null)).toBeNull();
});

it("with no account only this tab keeps them: the next person on the computer finds nothing", () => {
  keep(null, answers);
  expect(readKept(null)).toEqual(answers);
  expect(localStorage).toHaveLength(0);
});

it("finished, nothing is left", () => {
  keep("user_1", answers);
  forgetOnDevice();
  expect(readKept("user_1")).toEqual(answers); // this tab, until its next page has opened
  forgetKept();
  expect(readKept("user_1")).toBeNull();
});
