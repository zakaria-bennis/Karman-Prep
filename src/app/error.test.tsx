// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PROBE_TIMEOUT_MS, resetConnection } from "@/lib/connection/online";

/**
 * The error screen says "You're offline." only when the browser says so AND Karman did not answer
 * (lib/connection/online.ts). Safari's flag can read false while the network works: then the screen
 * says what really happened, with Try again and the home page link.
 */
vi.mock("@/lib/deploy/useSkewReload", () => ({ useSkewReload: () => false }));

import AppError from "./error";

const flag = (onLine: boolean) =>
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value: onLine });
const probe = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", probe);
});
afterEach(() => {
  cleanup();
  flag(true);
  resetConnection();
  probe.mockReset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("a false flag while Karman answers: the usual words, not offline", async () => {
  probe.mockResolvedValue(new Response(null, { status: 200 }));
  flag(false);
  render(<AppError error={new Error("boom")} retry={() => {}} />);
  await act(() => vi.advanceTimersByTimeAsync(PROBE_TIMEOUT_MS));
  expect(screen.getByRole("heading").textContent).toBe("Something went wrong on our side.");
  expect(screen.getByText("Go to the home page")).toBeTruthy();
});

it("the flag false and no answer: offline", async () => {
  probe.mockRejectedValue(new TypeError("Load failed"));
  flag(false);
  render(<AppError error={new Error("boom")} retry={() => {}} />);
  await act(() => vi.advanceTimersByTimeAsync(10));
  expect(screen.getByRole("heading").textContent).toBe("You're offline.");
});
