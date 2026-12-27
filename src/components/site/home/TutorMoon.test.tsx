// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import TutorMoon, { EACH_MS } from "./TutorMoon";

const tutors = [
  { src: "/made-up-1.webp", name: "Made-up One", line: "Made-up line" },
  { src: "/made-up-2.webp", name: "Made-up Two" },
  { src: "/made-up-3.webp", name: "Made-up Three" },
];
let see: (on: boolean) => void;
let calm = false;

beforeEach(() => {
  vi.useFakeTimers();
  calm = false;
  vi.stubGlobal("matchMedia", () => ({ matches: calm }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
        see = (on) => cb([{ isIntersecting: on }]);
      }
      observe() {}
      disconnect() {}
    }
  );
});
afterEach(() => vi.useRealTimers());

const face = () => screen.getByRole("button");
const up = () => face().getAttribute("aria-label");
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
/** A finger that lands, moves sideways and lifts, with the click a real drag may still end in. */
const swipe = (px: number) => {
  fireEvent.pointerDown(face(), { pointerId: 1, isPrimary: true, clientX: 200 });
  fireEvent.pointerMove(face(), { pointerId: 1, isPrimary: true, clientX: 200 + px });
  fireEvent.pointerUp(face(), { pointerId: 1, isPrimary: true, clientX: 200 + px });
  fireEvent.click(face());
};

it("opens on the one asked for, and says the name and the line", () => {
  render(<TutorMoon tutors={tutors} first={2} />);
  expect(up()).toBe("Made-up Three");
  fireEvent.click(face());
  expect(up()).toBe("Made-up One, Made-up line");
});

it("moves on by itself only while it is on screen", () => {
  render(<TutorMoon tutors={tutors} />);
  wait(EACH_MS * 2);
  expect(up()).toContain("Made-up One");
  act(() => see(true));
  wait(EACH_MS);
  expect(up()).toBe("Made-up Two");
  act(() => see(false));
  wait(EACH_MS * 2);
  expect(up()).toBe("Made-up Two");
});

it("stays where a visitor leaves it after a tap", () => {
  render(<TutorMoon tutors={tutors} />);
  act(() => see(true));
  fireEvent.click(face());
  expect(up()).toBe("Made-up Two");
  wait(EACH_MS * 3);
  expect(up()).toBe("Made-up Two");
});

it("a swipe goes one way or the other, once, and a short drag goes nowhere", () => {
  render(<TutorMoon tutors={tutors} />);
  swipe(-80);
  expect(up()).toBe("Made-up Two");
  swipe(80);
  expect(up()).toContain("Made-up One");
  swipe(80);
  expect(up()).toBe("Made-up Three");
  swipe(-20);
  expect(up()).toBe("Made-up Three");
});

it("never moves by itself for a visitor who asked for less motion", () => {
  calm = true;
  render(<TutorMoon tutors={tutors} />);
  act(() => see(true));
  wait(EACH_MS * 3);
  expect(up()).toContain("Made-up One");
});
