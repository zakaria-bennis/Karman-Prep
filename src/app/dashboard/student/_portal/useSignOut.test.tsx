// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const c = vi.hoisted(() => ({
  state: { user: null as null | object, isLoaded: false },
  clerk: { signOut: vi.fn(async () => undefined) },
  full: vi.fn(async () => undefined),
}));
vi.mock("@clerk/nextjs", () => ({ useClerk: () => c.clerk, useUser: () => c.state }));
vi.mock("@/lib/auth/sign-out", () => ({
  AFTER_SIGN_OUT: "/",
  signOutFully: c.full,
  stayHere: () => {},
}));
import { useSignOut } from "./useSignOut";

beforeEach(() => {
  vi.useFakeTimers();
  c.full.mockClear();
  c.state = { user: null, isLoaded: false };
});

afterEach(() => void vi.useRealTimers());

it("pressed before Clerk has loaded, waits and then ends the session, once", () => {
  const { result, rerender } = renderHook(() => useSignOut());
  act(() => result.current.signOut());
  expect(result.current.leaving).toBe(true);
  expect(c.full).not.toHaveBeenCalled();
  c.state = { user: {}, isLoaded: true };
  rerender();
  act(() => result.current.signOut());
  rerender();
  expect(c.full).toHaveBeenCalledTimes(1);
});

it("gives the button back when Clerk never loads", () => {
  const { result } = renderHook(() => useSignOut());
  act(() => result.current.signOut());
  act(() => vi.advanceTimersByTime(10_000));
  expect(result.current.leaving).toBe(false);
  expect(c.full).not.toHaveBeenCalled();
});

it("goes on to another page, and says so when Clerk never loads", () => {
  const { result } = renderHook(() => useSignOut());
  act(() => result.current.signOutTo("/auth/sign-in"));
  expect(result.current.leaving).toBe(true);
  act(() => vi.advanceTimersByTime(10_000));
  expect(result.current).toMatchObject({ leaving: false, stuck: true });
  expect(c.full).not.toHaveBeenCalled();
});

it("comes back when Clerk fails or never answers, and the next press signs out", async () => {
  c.state = { user: {}, isLoaded: true };
  c.full.mockImplementation(() => new Promise(() => {}));
  const { result } = renderHook(() => useSignOut());
  act(() => result.current.signOutTo("/auth/sign-in"));
  expect(c.full).toHaveBeenLastCalledWith(c.clerk, "/auth/sign-in", expect.any(Function));
  act(() => vi.advanceTimersByTime(10_000));
  expect(result.current).toMatchObject({ leaving: false, stuck: true });

  act(() => result.current.signOutTo("/auth/sign-up"));
  expect(result.current).toMatchObject({ leaving: true, stuck: false });
  const failed = (c.full.mock.lastCall as unknown as [object, string, () => void])[2];
  act(() => failed());
  expect(result.current).toMatchObject({ leaving: false, stuck: true });
  expect(c.full).toHaveBeenCalledTimes(2);
});
