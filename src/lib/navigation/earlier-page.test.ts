// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { hasEarlierPage } from "./earlier-page";

const put = (navigation: unknown, length: number) => {
  vi.stubGlobal("navigation", navigation);
  vi.spyOn(window.history, "length", "get").mockReturnValue(length);
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("a saved link opened from another site has no earlier page here", () => {
  put({ canGoBack: false }, 2);
  expect(hasEarlierPage()).toBe(false);
});

it("a page reached from another of ours has one", () => {
  put({ canGoBack: true }, 5);
  expect(hasEarlierPage()).toBe(true);
});

it("a browser without the list is asked how long the history is", () => {
  put(undefined, 1);
  expect(hasEarlierPage()).toBe(false);
  put(undefined, 2);
  expect(hasEarlierPage()).toBe(true);
});
