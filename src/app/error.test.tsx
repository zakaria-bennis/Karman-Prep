// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PROBE_TIMEOUT_MS, resetConnection } from "@/lib/connection/online";

/**
 * The error screen says "You're offline." only when the browser says so AND Karman did not answer
 * (lib/connection/online.ts). Safari's flag can read false while the network works: then the screen
 * says what really happened, with Try again and the home page link.
 */
vi.mock("next/font/local", () => ({ default: () => ({ variable: "font" }) }));
vi.mock("@/lib/deploy/useSkewReload", () => ({ useSkewReload: () => false }));

import AppError from "./error";
import GlobalError from "./global-error";
import MissingInApp from "./not-found";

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

it("with no connection, nothing on the screen leads to a page that would fail too", async () => {
  probe.mockRejectedValue(new TypeError("Load failed"));
  flag(false);
  render(<AppError error={new Error("boom")} retry={() => {}} />);
  await act(() => vi.advanceTimersByTimeAsync(10));
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});

it("a missing page, a failed page and a failed frame share one screen, words first and the fox after", async () => {
  vi.useRealTimers();
  const retry = vi.fn();
  for (const [page, title] of [
    [<MissingInApp key="a" />, "Umm... where are we?"],
    [
      <AppError key="b" error={new Error("boom")} retry={retry} />,
      "Something went wrong on our side.",
    ],
    [
      <GlobalError key="c" error={new Error("boom")} reset={retry} />,
      "Something went wrong on our side.",
    ],
  ] as const) {
    const { container } = render(page);
    expect(container.querySelector(".sp h1")?.textContent).toBe(title);
    expect(container.querySelector(".sp-fox")).toBeNull();
    await waitFor(() => expect(container.querySelector(".sp-room .sp-fox")).not.toBeNull());
    expect(container.querySelectorAll(".sp-stars")).toHaveLength(3);
    cleanup();
  }
});

it("a missing page inside the app goes back to where they were", () => {
  const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
  window.history.pushState({}, "", "/learn/gone");
  render(<MissingInApp />);
  fireEvent.click(screen.getByRole("link", { name: "Take me back" }));
  expect(back).toHaveBeenCalledTimes(1);
  back.mockRestore();
});
