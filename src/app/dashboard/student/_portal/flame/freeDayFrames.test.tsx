// @vitest-environment jsdom
// "Your streak is safe" on a computer that draws nothing: its words come and its buttons act all the same (founder,
// 2026-12-28: Start and Later did nothing).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FreeDay } from "./FreeDay";

vi.mock("@/lib/painting/useStill", () => ({ useStill: () => false }));

const closed = vi.fn();
const started = vi.fn();
const open = async () => {
  render(
    <FreeDay
      missed="Tuesday"
      circle="#circle"
      flame="#flame"
      busy={() => false}
      onShown={() => {}}
      onClosed={closed}
      onStart={started}
    />
  );
  // its pictures come, then its words
  await act(async () => vi.advanceTimersByTimeAsync(10));
  await act(async () => vi.advanceTimersByTimeAsync(6000));
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  HTMLImageElement.prototype.decode = () => Promise.resolve();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  closed.mockClear();
  started.mockClear();
});

it.each([
  ["Later", closed],
  ["Start the Daily 10", started],
])("%s acts within a second when no picture comes, and once", async (name, done) => {
  await open();
  expect(screen.getByRole("heading", { hidden: true }).closest("[inert]")).toBeNull();
  fireEvent.click(screen.getByText(name));
  await act(async () => vi.advanceTimersByTimeAsync(900));
  expect(done).toHaveBeenCalledTimes(1);
  await act(async () => vi.advanceTimersByTimeAsync(3000));
  expect(done).toHaveBeenCalledTimes(1);
});
