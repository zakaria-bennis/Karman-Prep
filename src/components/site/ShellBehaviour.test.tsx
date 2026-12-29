// @vitest-environment jsdom
// The website's light and dark switch: the page changes at the press, and back at the next one.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("./live/alive", () => ({ startAlive: () => () => {} }));
vi.mock("./live/kit", () => ({ line: { start: vi.fn(), done: vi.fn() }, orb: vi.fn() }));
vi.mock("./live/press", () => ({ watchPresses: () => () => {} }));
import ShellBehaviour from "./ShellBehaviour";

beforeEach(() => {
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

it("changes the page in the press itself, and a second press turns it straight back", () => {
  const ks = page();
  const knob = screen.getByText("Dark mode");
  act(() => knob.click());
  expect(ks.dataset.mode).toBe("dark");
  expect(knob.getAttribute("aria-checked")).toBe("true");
  act(() => knob.click());
  expect(ks.dataset.mode).toBe("light");
  expect(knob.getAttribute("aria-checked")).toBe("false");
  expect(localStorage.getItem("karman-site-theme")).toBe("light");
});

it("a page brought back by the browser takes the choice made on the page after it", () => {
  const ks = page();
  localStorage.setItem("karman-site-theme", "dark");
  const show = (persisted: boolean) =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted }));
  show(false);
  expect(ks.dataset.mode).toBe("light");
  show(true);
  expect(ks.dataset.mode).toBe("dark");
  expect(screen.getByText("Dark mode").getAttribute("aria-checked")).toBe("true");
});
