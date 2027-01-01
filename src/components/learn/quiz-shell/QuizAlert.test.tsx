// @vitest-environment jsdom
// The message about a send that failed brings itself into sight, each time it fails: on a phone the choices
// often fill more than the screen, and Submit seemed to do nothing.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ANSWERED_ELSEWHERE, NOT_SENT, QuizAlert } from "./QuizAlert";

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

it("goes when the connection is back, and is said again when the next send fails", () => {
  const { rerender } = render(<QuizAlert text={NOT_SENT} tries={1} />);
  act(() => void window.dispatchEvent(new Event("online")));
  expect(screen.queryByRole("alert")).toBeNull();
  rerender(<QuizAlert text={NOT_SENT} tries={2} />);
  expect(screen.getByRole("alert").textContent).toBe(NOT_SENT);
});

it("a message that is not about the connection stays", () => {
  render(<QuizAlert text={ANSWERED_ELSEWHERE} />);
  act(() => void window.dispatchEvent(new Event("online")));
  expect(screen.getByRole("alert").textContent).toBe(ANSWERED_ELSEWHERE);
});
