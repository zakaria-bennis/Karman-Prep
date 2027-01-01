// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useFresh } from "./useFresh";

const NOW = Date.parse("2027-01-04T22:00:00Z");
beforeEach(() => void vi.useFakeTimers({ now: NOW }));
const NONE: never[] = [];
afterEach(() => void vi.useRealTimers());
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
const back = () => act(() => void document.dispatchEvent(new Event("visibilitychange")));
const open = (...sessions: { startsAt: string; endsAt: string }[]) => {
  const refresh = vi.fn();
  renderHook(() => useFresh(1, sessions, refresh));
  return refresh;
};

it("reads the page again when it is looked at again, at most once a minute", () => {
  const refresh = open();
  back();
  expect(refresh).not.toHaveBeenCalled();
  act(() => void vi.advanceTimersByTime(5 * 60_000));
  expect(refresh).not.toHaveBeenCalled();
  back();
  back();
  expect(refresh).toHaveBeenCalledTimes(1);
});

it("reads it each minute while a session is on, so one ended early does not stay", () => {
  const refresh = open({ startsAt: at(2), endsAt: at(5) });
  act(() => void vi.advanceTimersByTime(60_000));
  expect(refresh).not.toHaveBeenCalled();
  act(() => void vi.advanceTimersByTime(3 * 60_000));
  expect(refresh).toHaveBeenCalledTimes(3);
  act(() => void vi.advanceTimersByTime(30 * 60_000));
  expect(refresh.mock.calls.length).toBeLessThanOrEqual(5);
});

it("reads an open chat each minute, also when the answer comes late in the minute", () => {
  const refresh = vi.fn();
  const { rerender } = renderHook(
    ({ data, chat }: { data: number; chat: boolean }) => useFresh(data, NONE, refresh, chat),
    { initialProps: { data: 1, chat: false } }
  );
  act(() => void vi.advanceTimersByTime(10 * 60_000));
  expect(refresh).not.toHaveBeenCalled();
  rerender({ data: 1, chat: true });
  for (const data of [2, 3, 4]) {
    act(() => void vi.advanceTimersByTime(60_000));
    expect(refresh).toHaveBeenCalledTimes(data - 1);
    act(() => void vi.advanceTimersByTime(2_000));
    rerender({ data, chat: true });
  }
  // looked at again, as when a phone is unlocked
  back();
  expect(refresh).toHaveBeenCalledTimes(3);
  act(() => void vi.advanceTimersByTime(20_000));
  back();
  expect(refresh).toHaveBeenCalledTimes(4);
});
