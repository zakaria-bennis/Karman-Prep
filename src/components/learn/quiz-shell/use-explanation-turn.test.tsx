// @vitest-environment jsdom
// The calculator makes way for an explanation: it slides away first, and only then the explanation
// comes in, so the question never shares the screen with both.
import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock("./motion", () => ({ useShellMotion: () => ({ reduced: motion.reduced }) }));
import { CALCULATOR_AWAY_MS, useExplanationTurn } from "./use-shell-effects";

beforeEach(() => {
  vi.useFakeTimers();
  motion.reduced = false;
});
afterEach(() => vi.useRealTimers());

type P = { qid: string; explained: boolean; calculator: boolean };
/** The shell's own wiring: putting the calculator away turns its open state off. */
const start = (initialProps: P) => {
  const putAway = vi.fn();
  const hook = renderHook((p: P) => useExplanationTurn(p.qid, p.explained, p.calculator, putAway), {
    initialProps,
    wrapper: StrictMode,
  });
  return { ...hook, putAway };
};
const ASKED = { qid: "a", explained: false, calculator: false };

it("shows the explanation at once when no calculator is out", () => {
  const { result, rerender, putAway } = start(ASKED);
  expect(result.current).toBe(false);
  rerender({ ...ASKED, explained: true });
  expect(result.current).toBe(true);
  expect(putAway).not.toHaveBeenCalled();
});

it("puts the calculator away first, and shows the explanation once it has gone", () => {
  const { result, rerender, putAway } = start({ ...ASKED, calculator: true });
  // graded, right or wrong, with the calculator out: never the three together, not for a frame
  rerender({ qid: "a", explained: true, calculator: true });
  expect(result.current).toBe(false);
  expect(putAway).toHaveBeenCalled();
  // the shell closes it; the explanation still waits while it slides away
  rerender({ qid: "a", explained: true, calculator: false });
  act(() => void vi.advanceTimersByTime(CALCULATOR_AWAY_MS - 1));
  expect(result.current).toBe(false);
  act(() => void vi.advanceTimersByTime(1));
  expect(result.current).toBe(true);
});

it("does not wait when motion is reduced: the calculator is gone at once", () => {
  motion.reduced = true;
  const { result, rerender, putAway } = start({ ...ASKED, calculator: true });
  rerender({ qid: "a", explained: true, calculator: true });
  expect(putAway).toHaveBeenCalled();
  act(() => void vi.advanceTimersByTime(0));
  expect(result.current).toBe(true);
});

it("leaves a calculator opened beside an explanation already showing", () => {
  const { result, rerender, putAway } = start({ ...ASKED, explained: true });
  expect(result.current).toBe(true);
  rerender({ qid: "a", explained: true, calculator: true });
  expect(result.current).toBe(true);
  expect(putAway).not.toHaveBeenCalled();
});

it("waits for the next question's own explanation, not the last one's", () => {
  const { result, rerender } = start({ ...ASKED, calculator: true });
  rerender({ qid: "a", explained: true, calculator: true });
  // on to the next question before the calculator has gone: nothing of it is explained yet
  rerender({ qid: "b", explained: false, calculator: false });
  expect(result.current).toBe(false);
  act(() => void vi.runAllTimers());
  expect(result.current).toBe(false);
  rerender({ qid: "b", explained: true, calculator: false });
  expect(result.current).toBe(true);
});
