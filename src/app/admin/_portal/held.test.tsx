// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DOUBLE_MS } from "./client";
import { HOLD_MS, Held, useHeld } from "./held";

const save = vi.fn();
function Verdict() {
  const { held, hold, undo } = useHeld<string>(save);
  return held ? (
    <Held words={`Marked ${held}`} onUndo={undo} />
  ) : (
    <button onClick={() => hold("fake")}>Fake</button>
  );
}
beforeEach(() => {
  save.mockClear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

it("saves once the moment has passed, and only once", () => {
  const { unmount } = render(<Verdict />);
  fireEvent.click(screen.getByText("Fake"));
  wait(HOLD_MS - 100);
  expect(save).not.toHaveBeenCalled();
  wait(200);
  unmount();
  expect(save.mock.calls).toEqual([["fake", false]]);
});

it("saves nothing after Undo, and asks again", () => {
  const { unmount } = render(<Verdict />);
  fireEvent.click(screen.getByText("Fake"));
  wait(DOUBLE_MS);
  fireEvent.click(screen.getByText("Undo"));
  expect(screen.getByText("Fake")).toBeTruthy();
  wait(HOLD_MS * 2);
  unmount();
  expect(save).not.toHaveBeenCalled();
});

it("saves at once when the row is left before the moment is over", () => {
  const { unmount } = render(<Verdict />);
  fireEvent.click(screen.getByText("Fake"));
  unmount();
  // the row is gone, so whoever saves it has to say elsewhere what became of it
  expect(save.mock.calls).toEqual([["fake", true]]);
});

it("a double press still saves: its second half, on Undo, is not meant", () => {
  render(<Verdict />);
  fireEvent.click(screen.getByText("Fake"));
  wait(DOUBLE_MS - 100);
  fireEvent.click(screen.getByText("Undo"));
  expect(screen.getByText("Marked fake")).toBeTruthy();
  wait(HOLD_MS);
  expect(save.mock.calls).toEqual([["fake", false]]);
});

it("a tab closed before it is saved asks first, and only then", () => {
  const closing = () => {
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  };
  render(<Verdict />);
  expect(closing()).toBe(false);
  fireEvent.click(screen.getByText("Fake"));
  expect(closing()).toBe(true);
  wait(HOLD_MS + 100);
  expect(closing()).toBe(false);
});
