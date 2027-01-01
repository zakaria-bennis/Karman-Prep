// @vitest-environment jsdom
// The second of two quick taps is not a tap on what the first one brought under the finger.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openTrialOffer, closeTrialOffer, useTrialOffer } from "./trial/offerStore";

const tap = (at: number, detail = 1) => ({ clientX: at, clientY: at, detail });
const below = vi.fn();
function Page() {
  const open = useTrialOffer();
  return open ? (
    <button onClick={closeTrialOffer}>veil</button>
  ) : (
    <button onClick={() => (below(), openTrialOffer("lock"))}>Upgrade</button>
  );
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  act(closeTrialOffer);
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("leaves the window open, and hears the next real tap", () => {
  render(<Page />);
  fireEvent.click(screen.getByText("Upgrade"), tap(100));
  fireEvent.click(screen.getByText("veil"), tap(102, 2));
  expect(screen.getByText("veil")).toBeInTheDocument();
  fireEvent.click(screen.getByText("veil"), tap(102));
  // closed by that tap: its own second one does not open it again
  fireEvent.click(screen.getByText("Upgrade"), tap(102, 2));
  expect(below).toHaveBeenCalledTimes(1);
});

it("hears a tap elsewhere, a later one, and a key", () => {
  render(<Page />);
  fireEvent.click(screen.getByText("Upgrade"), tap(100));
  fireEvent.click(screen.getByText("veil"), tap(300));
  expect(screen.getByText("Upgrade")).toBeInTheDocument();
  vi.advanceTimersByTime(1000);
  fireEvent.click(screen.getByText("Upgrade"), tap(300));
  vi.advanceTimersByTime(600);
  fireEvent.click(screen.getByText("veil"), tap(300));
  expect(screen.getByText("Upgrade")).toBeInTheDocument();
  vi.advanceTimersByTime(600);
  fireEvent.click(screen.getByText("Upgrade"), tap(0, 0));
  fireEvent.click(screen.getByText("veil"), tap(0, 0));
  expect(screen.getByText("Upgrade")).toBeInTheDocument();
});
