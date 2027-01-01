// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { keepRefused, wasRefused } from "./payRefused";

afterEach(() => void vi.useRealTimers());

it("is said once, by the same page loaded at once, and by no other", () => {
  window.history.replaceState(null, "", "/reserve/pay?id=1");
  keepRefused("$95");
  window.history.replaceState(null, "", "/reserve/pay?id=1&again=1");
  expect(wasRefused()).toBe("$95");
  expect(wasRefused()).toBeNull();

  keepRefused("$95");
  window.history.replaceState(null, "", "/checkout/pay?s=2");
  expect(wasRefused()).toBeNull();

  vi.useFakeTimers({ now: Date.now() });
  keepRefused("$95");
  vi.advanceTimersByTime(5 * 60_000);
  expect(wasRefused()).toBeNull();
});
