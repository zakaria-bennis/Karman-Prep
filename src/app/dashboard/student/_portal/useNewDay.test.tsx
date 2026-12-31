// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const refresh = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ replace: refresh }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { leaveScreen, takeScreen } from "./play/quizUp";
import { useNewDay } from "./useNewDay";

beforeEach(() => {
  vi.useFakeTimers();
  // half past one in the morning, Central
  vi.setSystemTime(new Date("2026-12-28T07:30:00Z"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  refresh.mockClear();
});
const back = () => window.dispatchEvent(new Event("focus"));

it("reads the page again when the student comes back to it on another day", () => {
  renderHook(() => useNewDay("2026-12-27"));
  expect(refresh).not.toHaveBeenCalled();
  back();
  expect(refresh).toHaveBeenCalledOnce();
});

it("leaves it alone on the same day, on the design page, and under a quiz", () => {
  renderHook(() => useNewDay("2026-12-28"));
  renderHook(() => useNewDay(undefined));
  back();
  const quiz = {};
  renderHook(() => useNewDay("2026-12-27"));
  takeScreen(quiz);
  back();
  leaveScreen(quiz);
  expect(refresh).not.toHaveBeenCalled();
});

it("turns over at the student's own midnight too", () => {
  // half past two in New York is the same new day; half past eleven at night in Los Angeles is the old one
  const own = (zone: string) => ({ day: "2026-12-27", zone });
  renderHook(() => useNewDay("2026-12-28", own("America/Los_Angeles")));
  back();
  expect(refresh).not.toHaveBeenCalled();
  renderHook(() => useNewDay("2026-12-28", own("America/New_York")));
  back();
  expect(refresh).toHaveBeenCalledOnce();
});
