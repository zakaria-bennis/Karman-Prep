// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const c = vi.hoisted(() => ({
  state: { user: null as null | object, isLoaded: false },
  clerk: { signOut: vi.fn(async () => undefined) },
  full: vi.fn(async () => undefined),
}));
vi.mock("@clerk/nextjs", () => ({ useClerk: () => c.clerk, useUser: () => c.state }));
vi.mock("@/lib/auth/sign-out", () => ({ AFTER_SIGN_OUT: "/", signOutFully: c.full }));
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
