import { expect, it } from "vitest";
import { overlapPx, phoneKeyHeight, phoneKeypadState, tabletKeyHeight } from "./phone-keypad";

const rect = (top: number, bottom: number, width = 390) =>
  ({ top, bottom, height: bottom - top, width }) as DOMRect;

it("measures how much of the graph the keypad covers", () => {
  expect(overlapPx(rect(0, 354), rect(675, 844))).toBe(0); // stacked: the keypad is below
  expect(overlapPx(rect(0, 390), rect(221, 390))).toBe(169); // side by side: over the bottom
  expect(overlapPx(rect(0, 100), rect(-50, 400))).toBe(100);
  expect(overlapPx(rect(0, 390), rect(221, 390, 0))).toBe(0); // a hidden keypad covers nothing
});

it("upright on a phone with the keypad open the root says open or bar; elsewhere nothing (owner, 2026-10-21)", () => {
  const upright = { phone: true, layout: "stacked", keypadOpen: true, minimized: false } as const;
  expect(phoneKeypadState(upright)).toBe("open");
  expect(phoneKeypadState({ ...upright, minimized: true })).toBe("bar");
  expect(phoneKeypadState({ ...upright, keypadOpen: false })).toBeUndefined();
  expect(phoneKeypadState({ ...upright, layout: "desktop" })).toBeUndefined(); // on its side
  expect(phoneKeypadState({ ...upright, phone: false })).toBeUndefined(); // a tablet or desktop
});

it("a phone's keys are 49 px where the list keeps its toolbar and a whole row, and never under 44 until the graph would be too small (founder, 2026-12-09, 2026-12-16)", () => {
  // the quiz gives the calculator the page's height less 73 px (measured 2026-12-09: a 57 px top
  // bar, 8 px under it and 8 px at the bottom)
  expect(phoneKeyHeight(956 - 73)).toBe(49); // 440 x 956, the phone he measured
  expect(phoneKeyHeight(844 - 73)).toBe(49); // 390 x 844
  expect(phoneKeyHeight(667 - 73)).toBe(49); // 375 x 667
  expect(phoneKeyHeight(664 - 73)).toBe(49); // 390 x 664: Safari's page, bars showing, on a 390 x 844 phone
  expect(phoneKeyHeight(629 - 73)).toBe(46); // 375 x 629: the same on a 375 x 812 phone
  expect(phoneKeyHeight(575)).toBe(49);
  expect(phoneKeyHeight(574)).toBe(48); // the list would lose part of its row at 49
  expect(phoneKeyHeight(540)).toBe(44);
  expect(phoneKeyHeight(539)).toBe(44); // from here the graph gives up the room
  expect(phoneKeyHeight(553 - 73)).toBe(44); // 375 x 553: an iPhone SE in Safari, bars showing
  expect(phoneKeyHeight(568 - 73)).toBe(44); // 320 x 568
  expect(phoneKeyHeight(459)).toBeNull();
  expect(phoneKeyHeight(undefined)).toBeNull();
  expect(phoneKeyHeight(Infinity)).toBeNull();
});

it("a tablet's keys are 49 px for a finger, where the calculator is tall enough (founder, 2026-12-16)", () => {
  expect(tabletKeyHeight(1180 - 73)).toBe(49);
  expect(tabletKeyHeight(744 - 73)).toBe(49); // an iPad mini on its side
  expect(tabletKeyHeight(599)).toBeNull();
  expect(tabletKeyHeight(undefined)).toBeNull();
});
