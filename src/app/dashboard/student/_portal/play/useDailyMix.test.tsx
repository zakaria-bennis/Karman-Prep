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
import { useDailyMix } from "./useDailyMix";

beforeEach(() => {
  read.mockClear();
  auth.isLoaded = false;
  auth.userId = undefined;
});
afterEach(() => {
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
});
