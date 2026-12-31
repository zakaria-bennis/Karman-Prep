// @vitest-environment jsdom
// A new Private or Cohort student's first visit is the welcome and the placement exam; the tour and the challenge wait
// for the next one (G76). And the tour is seen once per account, not once per phone (G36).
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const load = async () => {
  vi.resetModules();
  return import("./tourStore");
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-30T15:00:00"));
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("holds what opens by itself on the first visit, also over a reload, and lets it go the next day", async () => {
  let store = await load();
  const { result, rerender } = renderHook(() => store.useScreenClear(false));
  expect(result.current).toBe(true);
  act(() => store.startFirstVisit());
  expect(result.current).toBe(false);
  // reloaded in the same tab
  store = await load();
  expect(renderHook(() => store.useScreenClear(false)).result.current).toBe(false);
  vi.setSystemTime(new Date("2026-12-31T08:00:00"));
  rerender();
  expect(renderHook(() => store.useScreenClear(false)).result.current).toBe(true);
});

it("lets it go in a new tab the same day", async () => {
  (await load()).startFirstVisit();
  sessionStorage.clear();
  const store = await load();
  expect(renderHook(() => store.useFirstVisit()).result.current).toBe(false);
});

it("does not open the tour on a second device, until Settings asks for it", async () => {
  const store = await load();
  expect(store.tourDone()).toBe(false);
  expect(store.tourKept(true)).toBe(false);
  expect(store.tourDone()).toBe(true);
  store.restartTour();
  expect(store.tourDone()).toBe(false);
});

it("tells the account when only this browser knows, and shows the tour at once when it is asked for", async () => {
  const store = await load();
  expect(store.tourKept(false)).toBe(false);
  store.markTourDone();
  expect(store.tourKept(false)).toBe(true);
  store.startFirstVisit();
  store.restartTour();
  expect(renderHook(() => store.useFirstVisit()).result.current).toBe(false);
});
