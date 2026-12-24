// @vitest-environment jsdom
// The card's change of metal at the end of a set or a Daily 10 (founder, 2026-12-24): it says what changed and why, goes
// on by itself or at a press, and is left out for a student who asked for less motion.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import gsap from "gsap";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Move } from "./SkillPill";

const still = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/painting/motion", async (real) => ({
  ...(await real<typeof import("@/lib/painting/motion")>()),
  prefersStill: () => still.on,
}));
vi.mock("../cards/engine", () => ({ createCards: () => Promise.reject(new Error("no 3D here")) }));
const { CardChange } = await import("./CardChange");

const done = vi.fn();
const show = (moves: Move[], activity: "set" | "daily") =>
  render(<CardChange moves={moves} activity={activity} after={1} onDone={done} />);

beforeEach(() => {
  still.on = false;
  done.mockClear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("says the new metal and what earned it", () => {
  show([{ skill: "Percentages", from: 1, to: 2 }], "set");
  expect(screen.getByRole("heading", { name: "Silver", hidden: true })).toBeInTheDocument();
  expect(screen.getByText("4 right in a row")).toBeInTheDocument();
});

it("says a drop is for now, and how to win it back", () => {
  show([{ skill: "Percentages", from: 3, to: 2 }], "daily");
  expect(screen.getByRole("heading", { name: "Silver for now", hidden: true })).toBeInTheDocument();
  expect(screen.getByText(/5 right in a row in a set brings Gold back/)).toBeInTheDocument();
});

it("turns several over side by side, the ones that dropped first", async () => {
  show(
    [
      { skill: "Percentages", from: 1, to: 2 },
      { skill: "Radians", from: 3, to: 2 },
    ],
    "daily"
  );
  await act(async () => void vi.advanceTimersByTime(1100));
  expect(screen.getByRole("heading", { name: "1 up, 1 down" })).toBeInTheDocument();
  expect(screen.getAllByRole("listitem").map((li) => li.querySelector("b")?.textContent)).toEqual([
    "Radians",
    "Percentages",
  ]);
});

it("goes on at a press, once it is open", async () => {
  show([{ skill: "Percentages", from: 1, to: 2 }], "set");
  fireEvent.click(screen.getByRole("dialog", { hidden: true }));
  await act(async () => void vi.advanceTimersByTime(1100));
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("dialog"));
  gsap.globalTimeline.totalTime(gsap.globalTimeline.totalTime() + 1);
  expect(done).toHaveBeenCalledTimes(1);
});

it("is left out with less motion asked for", () => {
  still.on = true;
  const { container } = show([{ skill: "Percentages", from: 1, to: 2 }], "set");
  expect(container).toBeEmptyDOMElement();
  expect(done).toHaveBeenCalled();
});
