// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  isLoaded: false,
  userId: undefined as string | null | undefined,
}));
const read = vi.hoisted(() => vi.fn(async () => ({ ok: true, value: { picks: [] } })));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => auth }));
vi.mock("@/app/learn/play-actions", () => ({ actionDailyMix: read }));

import { forgetDailyMix, takeDailyMix } from "./dailyMix";
import { CLERK_WAIT_MS, forgetClerkWait, useClerkWho, waitsForClerk } from "./useClerkWho";
import { useDailyMix } from "./useDailyMix";

beforeEach(() => {
  forgetClerkWait();
  read.mockClear();
  auth.isLoaded = false;
  auth.userId = undefined;
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  forgetDailyMix();
});

describe("the Daily 10 start page's read", () => {
  it("reads once, after Clerk has loaded, when the signed-in id arrives late", async () => {
    const { rerender, result } = renderHook(() => useDailyMix(true));
    expect(read).not.toHaveBeenCalled();
    auth.isLoaded = true;
    auth.userId = "user_a";
    await act(async () => rerender());
    expect(read).toHaveBeenCalledTimes(1);
    expect(result.current).toEqual({ ok: true, value: { picks: [] } });
    // Start then plays that same read: no second request
    await takeDailyMix(Intl.DateTimeFormat().resolvedOptions().timeZone, "user_a");
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("reads nothing on the design page", async () => {
    auth.isLoaded = true;
    auth.userId = "user_a";
    renderHook(() => useDailyMix(false));
    await act(async () => {});
    expect(read).not.toHaveBeenCalled();
  });
  it("reads without an id when Clerk's script never loads, after the wait", async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useDailyMix(true));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CLERK_WAIT_MS - 100);
    });
    expect(read).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(read).toHaveBeenCalledTimes(1);
    expect(result.current).toEqual({ ok: true, value: { picks: [] } });
    // Start then plays that same read (both read without an id)
    await takeDailyMix(Intl.DateTimeFormat().resolvedOptions().timeZone, undefined);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("waits for Clerk once a page: after the start page's wait, the layer does not wait again", async () => {
    vi.useFakeTimers();
    const first = renderHook(() => useClerkWho());
    expect(first.result.current.ready).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CLERK_WAIT_MS + 10);
    });
    expect(first.result.current.ready).toBe(true);
    const later = renderHook(() => useClerkWho());
    expect(later.result.current.ready).toBe(true);
  });

  it("forgets the page's wait when the student changes (a sign-out without a reload)", async () => {
    vi.useFakeTimers();
    const first = renderHook(() => useClerkWho());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CLERK_WAIT_MS + 10);
    });
    expect(first.result.current.ready).toBe(true);
    // Clerk arrives late as user_a: the same student, the wait stays spent
    auth.isLoaded = true;
    auth.userId = "user_a";
    await act(async () => first.rerender());
    auth.isLoaded = false;
    auth.userId = undefined;
    expect(renderHook(() => useClerkWho()).result.current.ready).toBe(true);
    // user_a signs out in this tab: the next student's Daily 10 waits for Clerk again
    auth.isLoaded = true;
    auth.userId = null;
    await act(async () => first.rerender());
    auth.isLoaded = false;
    auth.userId = undefined;
    const next = renderHook(() => useClerkWho());
    expect(next.result.current.ready).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CLERK_WAIT_MS + 10);
    });
    expect(next.result.current.ready).toBe(true);
  });

  it("holds only the Daily 10 for Clerk: every other activity opens at once", () => {
    expect(waitsForClerk("daily")).toBe(true);
    for (const kind of ["set", "endless", "review", "trial", "challenge", "strategy", "demo"])
      expect(waitsForClerk(kind)).toBe(false);
  });
});
