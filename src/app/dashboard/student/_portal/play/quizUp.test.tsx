// @vitest-environment jsdom
// Nothing opens by itself for a student who came for a class that is on or about to begin; once it is over, it does.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ classes: [] as { at: number; ends: number }[] }));
vi.mock("../portalData", () => ({
  usePortalData: () => ({ viewer: null, homework: { classes: m.classes } }),
}));
import { useQuizUp } from "./quizUp";

const MIN = 60_000;
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it.each([
  ["an hour away", 60, false],
  ["about to begin", 10, true],
  ["on", -20, true],
  ["over", -61, false],
])("a class %s", (_, minutes, holds) => {
  const at = Date.now() + minutes * MIN;
  m.classes = [{ at, ends: at + 60 * MIN }];
  const { result } = renderHook(() => useQuizUp(false));
  expect(result.current).toBe(holds);
  act(() => vi.advanceTimersByTime(70 * MIN));
  expect(result.current).toBe(false);
});
