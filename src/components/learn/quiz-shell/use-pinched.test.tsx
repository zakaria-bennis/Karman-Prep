// @vitest-environment jsdom
// The quiz knows when it is pinched bigger (and only then), and knows again when it is back.
import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { usePinched } from "./use-pinched";

/** A visual viewport whose width can be changed, firing resize as Safari does during a pinch. */
const listeners = new Set<() => void>();
const view = {
  width: 390,
  addEventListener: (_: string, fn: () => void) => listeners.add(fn),
  removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
};
Object.defineProperty(window, "visualViewport", { configurable: true, value: view });
Object.defineProperty(document.documentElement, "clientWidth", {
  configurable: true,
  get: () => 390,
});

const pinchTo = (scale: number) =>
  act(() => {
    view.width = 390 / scale;
    for (const fn of listeners) fn();
  });

it("is pinched only while the page is zoomed bigger, and not after zooming out", () => {
  const { result } = renderHook(() => usePinched());
  expect(result.current).toBe(false);
  pinchTo(2.5);
  expect(result.current).toBe(true);
  pinchTo(5);
  expect(result.current).toBe(true);
  pinchTo(1);
  expect(result.current).toBe(false);
});
