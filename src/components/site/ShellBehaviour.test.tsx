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
    <div id="ks" data-mode="light" data-top="">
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

it("a page reached without a full load takes the device's light, where it stayed dark", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {} }));
  const ks = () => document.getElementById("ks")!;
  const arrive = () => {
    cleanup();
    render(
      <div id="ks" data-mode="dark">
        <ShellBehaviour />
      </div>
    );
    return ks().dataset.mode;
  };
  expect(arrive()).toBe("light");
  localStorage.setItem("karman-site-theme", "dark");
  expect(arrive()).toBe("dark");
});

it("says whether the page stands at its top, for browsers that cannot tie the bar's color to the scroll", () => {
  const ks = page();
  expect(ks.hasAttribute("data-top")).toBe(true);
  vi.stubGlobal("scrollY", 200);
  act(() => void window.dispatchEvent(new Event("scroll")));
  expect(ks.hasAttribute("data-top")).toBe(false);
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

it("says on the page that the top bar is in use, so it stays at the foot", async () => {
  render(
    <div id="ks" data-mode="light" data-top="">
      <div className="hd">
        <a href="/program">Program</a>
        <button aria-expanded="false">You</button>
      </div>
      <button>Below</button>
      <ShellBehaviour />
    </div>
  );
  const ks = document.getElementById("ks")!;
  const inUse = (yes: boolean) => vi.waitFor(() => expect(ks.hasAttribute("data-bar")).toBe(yes));
  await inUse(false);
  act(() => screen.getByText("Program").focus());
  await inUse(true);
  act(() => screen.getByText("Below").focus());
  await inUse(false);
  // opened with a press that leaves the focus where it was, as in Safari
  screen.getByText("You").setAttribute("aria-expanded", "true");
  await inUse(true);
  screen.getByText("You").setAttribute("aria-expanded", "false");
  await inUse(false);
});

/** The page with its watchers in hand: each call says what the browser saw of one element. */
function watched(inside: React.ReactNode) {
  const all: { cb: (e: object[]) => void; on: Element[] }[] = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      on: Element[] = [];
      constructor(cb: (e: object[]) => void) {
        all.push({ cb, on: this.on });
      }
      observe(el: Element) {
        this.on.push(el);
      }
      unobserve() {}
      disconnect() {}
    }
  );
  render(
    <div id="ks" data-mode="light">
      {inside}
      <ShellBehaviour />
    </div>
  );
  return (el: Element, seen: object) =>
    act(() => all.filter((o) => o.on.includes(el)).forEach((o) => o.cb([{ target: el, ...seen }])));
}

it("shows a block many screens tall, which never shows an eighth of itself at once", () => {
  const see = watched(<div className="rv" />);
  const block = document.querySelector(".rv")!;
  const part = (height: number) => ({
    isIntersecting: true,
    intersectionRatio: height / 7000,
    intersectionRect: { height },
    rootBounds: { height: 360 },
  });
  see(block, part(60));
  expect(block).not.toHaveClass("on");
  see(block, part(200));
  expect(block).toHaveClass("on");
});

it("keeps the top bar on a page so short that its footer shows from the start", () => {
  const see = watched(<div className="ft-lake" />);
  const ks = document.getElementById("ks")!;
  see(document.querySelector(".ft-lake")!, { isIntersecting: true });
  expect(ks).not.toHaveAttribute("data-foot");
  vi.stubGlobal("scrollY", 300);
  act(() => void document.dispatchEvent(new Event("scroll")));
  expect(ks).toHaveAttribute("data-foot");
});

it("follows the light chosen in another tab, at once", () => {
  const ks = page();
  act(
    () =>
      void window.dispatchEvent(
        new StorageEvent("storage", { key: "karman-site-theme", newValue: "dark" })
      )
  );
  expect(ks.dataset.mode).toBe("dark");
  expect(screen.getByText("Dark mode").getAttribute("aria-checked")).toBe("true");
});
