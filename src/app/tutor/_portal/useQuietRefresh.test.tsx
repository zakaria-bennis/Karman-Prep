// @vitest-environment jsdom
// Moving through the tutor's menu reads the data afresh, but never while the connection is gone: a read that
// fails makes the router load the whole page again, and notes not saved yet went with it.
import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { useQuietRefresh } from "./useQuietRefresh";

const connection = (onLine: boolean) => {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value: onLine });
  window.dispatchEvent(new Event(onLine ? "online" : "offline"));
};
afterEach(() => {
  connection(true);
  router.refresh.mockReset();
});

it("reads afresh at once with a connection, and not again when one returns", () => {
  const { result } = renderHook(() => useQuietRefresh());
  result.current();
  expect(router.refresh).toHaveBeenCalledOnce();
  connection(true);
  expect(router.refresh).toHaveBeenCalledOnce();
});

it("waits for the connection, then reads once however many pages were opened", () => {
  const { result } = renderHook(() => useQuietRefresh());
  connection(false);
  result.current();
  result.current();
  expect(router.refresh).not.toHaveBeenCalled();
  connection(true);
  expect(router.refresh).toHaveBeenCalledOnce();
  connection(true);
  expect(router.refresh).toHaveBeenCalledOnce();
});
