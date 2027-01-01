// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usedBetween, useSectionClock } from "./section-clock";
import { sectionStart } from "./workspace";

const T = Date.parse("2027-01-01T10:00:00Z");
const MIN = 60_000;
const at = (...minutes: number[]) => minutes.map((m) => new Date(T + m * MIN).toISOString());
/** The clock as a section of fifteen minutes opens: minutes used. */
const used = (given: string[] = []) => {
  renderHook(() => useSectionClock("run:math", () => ({ given, seconds: 900 })));
  return (Date.now() - sectionStart("run:math")) / MIN;
};
const closeTab = () => {
  cleanup();
  sessionStorage.clear();
};

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.useFakeTimers({ now: T });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("counts the time between answers, never the time away", () => {
  expect(usedBetween([], 900)).toBe(0);
  expect(usedBetween(at(3), 900)).toBe(0);
  expect(usedBetween(at(4, 0, 2), 900)).toBe(4 * MIN);
  // a night between two answers counts as three minutes
  expect(usedBetween(at(0, 2, 900, 901), 900)).toBe(6 * MIN);
  // and a minute is always left
  expect(usedBetween(at(0, 3, 6, 9, 12, 15, 18), 900)).toBe(14 * MIN);
});

it("runs on while the tab is closed, as the student was told", () => {
  expect(used()).toBe(0);
  closeTab();
  vi.setSystemTime(T + 5 * MIN);
  expect(used(at(1, 2))).toBe(5);
});

it("never brings the student back to a section that is over", () => {
  used();
  closeTab();
  vi.setSystemTime(T + 600 * MIN);
  expect(used(at(1, 2, 4))).toBe(3);
});

it("goes on from the answers on another device, not from the start", () => {
  vi.setSystemTime(T + 12 * MIN);
  expect(used(at(1, 3, 5, 8))).toBe(7);
});
