// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BACK_SHOWN_MS, OFFLINE_GRACE_MS, OFFLINE_SHOWN_MS } from "@/lib/connection/online";
import { ConnectionNotice } from "./ConnectionNotice";

const connection = (onLine: boolean) => {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value: onLine });
  window.dispatchEvent(new Event(onLine ? "online" : "offline"));
};
const pill = () => screen.getByRole("status", { hidden: true });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  connection(true);
  vi.useRealTimers();
});

it("says nothing while the connection is fine", async () => {
  render(<ConnectionNotice />);
  await act(() => vi.advanceTimersByTimeAsync(BACK_SHOWN_MS + 100));
  expect(pill().dataset.notice).toBe("none");
  expect(pill().textContent).toBe("");
});

it("never shows for a blip", async () => {
  render(<ConnectionNotice />);
  await act(async () => connection(false));
  await act(() => vi.advanceTimersByTimeAsync(OFFLINE_GRACE_MS - 100));
  await act(async () => connection(true));
  await act(() => vi.advanceTimersByTimeAsync(OFFLINE_GRACE_MS));
  expect(pill().dataset.notice).toBe("none");
});

it("says offline, then back online, then leaves", async () => {
  render(<ConnectionNotice />);
  await act(async () => connection(false));
  await act(() => vi.advanceTimersByTimeAsync(OFFLINE_GRACE_MS));
  expect(pill().dataset.notice).toBe("offline");
  expect(pill().textContent).toBe("You're offline");

  await act(async () => connection(true));
  expect(pill().dataset.notice).toBe("back");
  expect(pill().textContent).toBe("Back online");

  await act(() => vi.advanceTimersByTimeAsync(BACK_SHOWN_MS));
  expect(pill().dataset.notice).toBe("none");
  expect(pill().getAttribute("aria-hidden")).toBe("true");
});

it("leaves after a few seconds offline, and still says back online on return", async () => {
  render(<ConnectionNotice />);
  await act(async () => connection(false));
  await act(() => vi.advanceTimersByTimeAsync(OFFLINE_GRACE_MS + OFFLINE_SHOWN_MS));
  expect(pill().dataset.notice).toBe("none");

  await act(async () => connection(true));
  expect(pill().dataset.notice).toBe("back");
  expect(pill().textContent).toBe("Back online");
});
