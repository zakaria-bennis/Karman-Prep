// @vitest-environment jsdom
// One activity leads straight to the next (founder, 2026-12-23): the Challenge is still fading when the
// next quiz comes up, and leaves that quiz's marks alone.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const player = vi.hoisted(() => ({ close: (_: boolean) => {} }));
vi.mock("server-only", () => ({}));
vi.mock("./play/usePlay", () => ({
  usePlay: (_: unknown, onClosed: (finished: boolean) => void) => {
    player.close = onClosed;
    return { layer: null, play: vi.fn(), playing: null };
  },
}));
vi.mock("./HomeworkHero", () => ({ HeroFlight: () => null }));
vi.mock("./homeworkMotion", () => ({ calm: () => true }));
const { ChallengeFlight } = await import("./HomeworkChallenge");

const root = document.documentElement;
afterEach(() => {
  cleanup();
  root.removeAttribute("data-quiz-up");
});

it("says a quiz is up while it flies, and takes that back when it is left before the questions", () => {
  const { unmount } = render(<ChallengeFlight onClosed={vi.fn()} />);
  expect(root.hasAttribute("data-quiz-up")).toBe(true);
  unmount();
  expect(root.hasAttribute("data-quiz-up")).toBe(false);
});

it("leaves the next quiz's mark alone when it goes", () => {
  const onClosed = vi.fn();
  const { unmount } = render(<ChallengeFlight onClosed={onClosed} />);
  act(() => player.close(true));
  expect(onClosed).toHaveBeenCalledExactlyOnceWith(true);
  root.setAttribute("data-quiz-up", ""); // the next quiz is up
  unmount();
  expect(root.hasAttribute("data-quiz-up")).toBe(true);
});

it("comes up by itself once a day and asks: the questions wait for Take it on, and Later leaves them", () => {
  const onClosed = vi.fn();
  render(<ChallengeFlight asks onClosed={onClosed} />);
  screen.getByText("1 question per subject to get the ball rolling");
  expect(root.hasAttribute("data-quiz-up")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Later" }));
  expect(onClosed).toHaveBeenCalledExactlyOnceWith(false);
  fireEvent.click(screen.getByRole("button", { name: "Take it on" }));
  expect(root.hasAttribute("data-quiz-up")).toBe(true);
});
