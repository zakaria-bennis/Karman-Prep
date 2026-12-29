// @vitest-environment jsdom
// The message about a send that failed brings itself into sight, each time it fails: on a phone the choices
// often fill more than the screen, and Submit seemed to do nothing.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NOT_SENT, QuizAlert } from "./QuizAlert";

const seen = vi.fn();
beforeEach(() => {
  seen.mockClear();
  Element.prototype.scrollIntoView = seen;
});
afterEach(cleanup);

it("comes into sight when it appears, and again when the same send fails again", () => {
  const { rerender } = render(<QuizAlert text={null} />);
  expect(seen).not.toHaveBeenCalled();
  rerender(<QuizAlert text={NOT_SENT} tries={1} />);
  expect(screen.getByRole("alert").textContent).toBe(NOT_SENT);
  expect(seen).toHaveBeenCalledTimes(1);
  rerender(<QuizAlert text={NOT_SENT} tries={1} />);
  expect(seen).toHaveBeenCalledTimes(1);
  rerender(<QuizAlert text={NOT_SENT} tries={2} />);
  expect(seen).toHaveBeenCalledTimes(2);
});
