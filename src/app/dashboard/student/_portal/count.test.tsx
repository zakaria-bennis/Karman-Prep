// @vitest-environment jsdom
// A number counts from what it was to what it is, quick at first, and lands on it exactly.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const how = vi.hoisted(() => ({ calm: false }));
vi.mock("./clock", () => ({ calm: () => how.calm }));
import { useCount } from "./count";

const Hours = ({ of }: { of: number }) => <p>{useCount(of)}</p>;
const shown = () => Number(screen.getByText(/^[\d.]+$/).textContent);

beforeEach(() => {
  how.calm = false;
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("counts to the new number and lands on it", () => {
  const { rerender } = render(<Hours of={2} />);
  expect(shown()).toBe(2);
  rerender(<Hours of={10} />);
  act(() => void vi.advanceTimersByTime(300));
  expect(shown()).toBeGreaterThan(6);
  expect(shown()).toBeLessThan(10);
  act(() => void vi.advanceTimersByTime(700));
  expect(shown()).toBe(10);
});

it("is there at once with less motion", () => {
  how.calm = true;
  const { rerender } = render(<Hours of={2} />);
  rerender(<Hours of={10} />);
  expect(shown()).toBe(10);
});
