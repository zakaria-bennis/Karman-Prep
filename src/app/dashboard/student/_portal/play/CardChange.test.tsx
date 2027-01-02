// @vitest-environment jsdom
// The cards that changed level, over an ending (founder, 2026-12-25): one at a time, the ones that dropped first, going
// on by itself or at a press, and left out for a student who asked for less motion. There is no 3D here, so what plays
// is the cards' own pictures, except where a test says so.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import gsap from "gsap";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Move } from "./SkillPill";

const still = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/painting/motion", async (real) => ({
  ...(await real<typeof import("@/lib/painting/motion")>()),
  prefersStill: () => still.on,
}));
/** The 3D cards, where a test has them. */
const engine = vi.hoisted(() => ({ now: null as object | null }));
vi.mock("../cards/engine", () => ({
  createCards: () =>
    engine.now ? Promise.resolve(engine.now) : Promise.reject(new Error("no 3D here")),
}));
const { CardChange } = await import("./CardChange");

const done = vi.fn();
const UP: Move = { skill: "Percentages", from: 1, to: 2 };
const DOWN: Move = { skill: "Probability", from: 3, to: 2 };
const show = (moves: Move[]) => render(<CardChange moves={moves} after={1} onDone={done} />);
const open = () => act(async () => void (await vi.advanceTimersByTimeAsync(1100)));
/** The name under the one card on the screen, and the pictures it turns between. */
const name = (el: HTMLElement) => el.querySelector<HTMLElement>("b[data-to]");
const pictures = (el: HTMLElement) =>
  [...el.querySelectorAll("img")].map((i) => i.getAttribute("src"));
const run = (seconds: number) =>
  act(async () => void gsap.globalTimeline.totalTime(gsap.globalTimeline.totalTime() + seconds));

beforeEach(() => {
  still.on = false;
  engine.now = null;
  done.mockClear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("shows one card at a time, the ones that dropped first", async () => {
  const { container } = show([UP, DOWN]);
  await open();
  expect(name(container)?.textContent).toBe("Probability");
  expect(pictures(container)).toHaveLength(2);
  expect(pictures(container)[0]).toMatch(/probability.*-3\.webp/);
  fireEvent.click(screen.getByRole("dialog"));
  expect(pictures(container)).toHaveLength(2);
  expect(pictures(container)[0]).toMatch(/percent.*-1\.webp/);
  expect(done).not.toHaveBeenCalled();
});

it("turns the skill's name from the old metal to the new with the card, and never says the level", async () => {
  const { container } = show([DOWN]);
  await open();
  const b = name(container)!;
  expect([b.dataset.from, b.dataset.to]).toEqual(["3", "2"]);
  expect(b.style.getPropertyValue("--turned")).not.toBe("100%");
  await run(2);
  expect(b.style.getPropertyValue("--turned")).toBe("100%");
  expect(container.querySelector("[aria-hidden]")?.textContent).toBe("Probability");
});

it("tells a screen reader which way each went, and how to win a level back", () => {
  show([UP, DOWN]);
  expect(screen.getAllByRole("listitem", { hidden: true }).map((li) => li.textContent)).toEqual([
    "Probability: down to Silver. 5 right in a row in a set brings Gold back.",
    "Percentages: up to Silver.",
  ]);
});

it("goes on at a press, once it is open, and is over once", async () => {
  show([UP]);
  fireEvent.click(screen.getByRole("dialog", { hidden: true }));
  await open();
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("dialog"));
  fireEvent.click(screen.getByRole("dialog"));
  await run(1);
  expect(done).toHaveBeenCalledTimes(1);
});

it("goes on by itself", async () => {
  show([UP]);
  await open();
  await run(8);
  await run(1);
  expect(done).toHaveBeenCalledTimes(1);
});

it("is left out with less motion asked for", () => {
  still.on = true;
  const { container } = show([UP]);
  expect(container).toBeEmptyDOMElement();
  expect(done).toHaveBeenCalled();
});

it("puts the sentence under the last line of a long name, and has the name leave room for it", async () => {
  const wide = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
  const high = vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
  const said = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(50);
  const change = vi.fn();
  // the canvas has one and a half pixels to each of the page's
  const nameFoot = vi.fn(() => 1080);
  const risk = { land: 0.5, over: 3 };
  engine.now = {
    beats: { up: risk, down: risk, risk, saved: risk },
    prepareChange: () => Promise.resolve(true),
    change,
    nameFoot,
    dispose: () => {},
  };
  show([{ skill: "Similar and congruent triangles", from: 4, to: 4, risk: "at" }]);
  await open();
  await act(async () => void (await vi.advanceTimersByTimeAsync(100)));
  const line = screen.getByText(/^At risk/);
  expect(line.style.getPropertyValue("--foot")).toBe("720px");
  // its own height, with 14 pixels over it and under it
  expect(change.mock.lastCall?.slice(2)).toEqual([600, 1200, 117]);
  expect(nameFoot).toHaveBeenLastCalledWith(expect.any(String), 600, 1200, 117);
  [wide, high, said].forEach((s) => s.mockRestore());
});

it("keeps Tab away from the buttons of the ending under it", async () => {
  show([UP]);
  await open();
  const scene = screen.getByRole("dialog");
  expect(document.activeElement).toBe(scene);
  expect(fireEvent.keyDown(scene, { key: "Tab" })).toBe(false);
  expect(done).not.toHaveBeenCalled();
});
