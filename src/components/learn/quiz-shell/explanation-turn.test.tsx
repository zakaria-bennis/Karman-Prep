// @vitest-environment jsdom
// The explanation and the calculator never open side by side: an open calculator slides away
// first, and only then does the explanation come in (founder, 2026-12-26).
import { act, cleanup, render, screen } from "@testing-library/react";
import { StrictMode, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DOCK_DROP_MS } from "@/components/calculator/CalculatorScope";
import { useExplanationTurn } from "./use-shell-effects";

type P = { qid: string; explained: boolean; reduced?: boolean; mode?: string; startOpen?: boolean };

/** The shell's own wiring in small: one open state, a calculator window, and the explanation. */
function Screen({ qid, explained, reduced = false, mode = "docked", startOpen = true }: P) {
  const [open, setOpen] = useState(startOpen);
  const turn = useExplanationTurn({
    qid,
    explained,
    calculatorOpen: open,
    reduced,
    closeCalculator: () => setOpen(false),
  });
  return (
    <div data-quiz-shell>
      <button onClick={() => setOpen(true)}>Calculator</button>
      {/* closed, the calculator keeps its window (and the student's work) and only hides it */}
      <div data-calculator-window data-mode={mode} hidden={!open} data-testid="calculator" />
      {turn && <aside>Explanation</aside>}
    </div>
  );
}
const show = (p: P) => render(<Screen {...p} />, { wrapper: StrictMode });
const explanation = () => screen.queryByText("Explanation");
const calculatorOpen = () => !screen.getByTestId("calculator").hidden;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("closes an open calculator first, then shows the explanation when its slide is over", () => {
  const { rerender } = show({ qid: "a", explained: false });
  expect(calculatorOpen()).toBe(true);
  rerender(<Screen qid="a" explained />);
  // the two are never on screen together, not even for the first frame
  expect(calculatorOpen()).toBe(false);
  expect(explanation()).toBeNull();
  act(() => void vi.advanceTimersByTime(DOCK_DROP_MS - 1));
  expect(explanation()).toBeNull();
  act(() => void vi.advanceTimersByTime(1));
  expect(explanation()).not.toBeNull();
  expect(calculatorOpen()).toBe(false);
});

it("shows the explanation at once when the calculator is closed", () => {
  const { rerender } = show({ qid: "a", explained: false, startOpen: false });
  rerender(<Screen qid="a" explained startOpen={false} />);
  expect(explanation()).not.toBeNull();
});

it("switches with no wait when motion is reduced", () => {
  const { rerender } = show({ qid: "a", explained: false, reduced: true });
  rerender(<Screen qid="a" explained reduced />);
  expect(calculatorOpen()).toBe(false);
  expect(explanation()).not.toBeNull();
});

it("does not wait for a calculator that closes without a slide (floating, or a phone's)", () => {
  const { rerender } = show({ qid: "a", explained: false, mode: "floating" });
  rerender(<Screen qid="a" explained mode="floating" />);
  expect(calculatorOpen()).toBe(false);
  expect(explanation()).not.toBeNull();
});

it("takes its turn again on a question that opens already explained", () => {
  const { rerender } = show({ qid: "a", explained: false });
  rerender(<Screen qid="b" explained />);
  expect(calculatorOpen()).toBe(false);
  expect(explanation()).toBeNull();
  act(() => void vi.advanceTimersByTime(DOCK_DROP_MS));
  expect(explanation()).not.toBeNull();
});

it("leaves a calculator the student opens again beside the explanation", () => {
  const { rerender } = show({ qid: "a", explained: false });
  rerender(<Screen qid="a" explained />);
  act(() => void vi.advanceTimersByTime(DOCK_DROP_MS));
  act(() => screen.getByText("Calculator").click());
  expect(calculatorOpen()).toBe(true);
  expect(explanation()).not.toBeNull();
});
