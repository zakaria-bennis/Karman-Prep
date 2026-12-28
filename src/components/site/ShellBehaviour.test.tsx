// @vitest-environment jsdom
// The website's light and dark switch: the page follows the knob a moment later, but at the press for
// anyone who holds motion still, by the device or by the footer's button.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("./live/alive", () => ({ startAlive: () => () => {} }));
vi.mock("./live/kit", () => ({ line: { start: vi.fn(), done: vi.fn() }, orb: vi.fn() }));
vi.mock("./live/press", () => ({ watchPresses: () => () => {} }));
import { SKY_WAIT } from "@/components/shared/skyTime";
import ShellBehaviour from "./ShellBehaviour";
import { setMotionPaused } from "./live/motion";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {} }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const page = () => {
  render(
    <div id="ks" data-mode="light">
      <button className="theme">Dark mode</button>
      <ShellBehaviour />
    </div>
  );
  return document.getElementById("ks")!;
};

it("changes the page a moment after the press", () => {
  const ks = page();
  act(() => screen.getByText("Dark mode").click());
  expect(ks.dataset.mode).toBe("light");
  act(() => void vi.advanceTimersByTime(SKY_WAIT.dark));
  expect(ks.dataset.mode).toBe("dark");
});

it("changes it at the press while the footer's button holds the page still", () => {
  setMotionPaused(true);
  const ks = page();
  act(() => screen.getByText("Dark mode").click());
  expect(ks.dataset.mode).toBe("dark");
});
