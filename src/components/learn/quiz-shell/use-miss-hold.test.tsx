// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useMissHold } from "./use-shell-effects";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

type P = { qid: string; graded: boolean; missed: boolean };
const start = (initialProps: P) =>
  renderHook((p: P) => useMissHold(p.qid, p.graded, p.missed), {
    initialProps,
    wrapper: StrictMode,
  });
const OPEN = { qid: "a", graded: false, missed: false };
const MISSED = { qid: "a", graded: true, missed: true };

it("holds after a miss graded in front of the student, then lets go", () => {
  const { result, rerender } = start(OPEN);
  expect(result.current).toBe(false);
  rerender(MISSED);
  expect(result.current).toBe(true);
  act(() => void vi.runAllTimers());
  expect(result.current).toBe(false);
});

// the free test page's question, opened again to read its explanation (E2E, 2026-12-24)
it("never holds a question that opens already missed", () => {
  const { result, rerender } = start(MISSED);
  expect(result.current).toBe(false);
  rerender({ ...MISSED, qid: "b" });
  expect(result.current).toBe(false);
});

it("holds once, not again when the student comes back to the question", () => {
  const { result, rerender } = start(OPEN);
  rerender(MISSED);
  act(() => void vi.runAllTimers());
  rerender({ ...OPEN, qid: "b" });
  rerender(MISSED);
  expect(result.current).toBe(false);
});
