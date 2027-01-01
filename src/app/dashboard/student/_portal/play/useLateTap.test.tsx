// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LATE_MS, useLateTap } from "./useLateTap";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("the second tap of a double tap does nothing on the ending it lands on; a tap after that does", () => {
  const next = vi.fn();
  const Ending = () => {
    useLateTap();
    return <button onClick={next}>Next</button>;
  };
  render(<Ending />);
  fireEvent.click(screen.getByText("Next"), { detail: 1 });
  expect(next).not.toHaveBeenCalled();
  vi.advanceTimersByTime(LATE_MS);
  fireEvent.click(screen.getByText("Next"), { detail: 1 });
  expect(next).toHaveBeenCalledTimes(1);
});
