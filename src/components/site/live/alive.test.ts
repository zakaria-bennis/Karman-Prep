// @vitest-environment jsdom
// The glints on a phone: they stand still while the page scrolls, go on after, and only where they are on screen.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startAlive } from "./alive";

let see: (list: { target: Element; isIntersecting: boolean }[]) => void;
let stop = () => {};
let mouse = false;

beforeEach(() => {
  vi.useFakeTimers();
  let first = true;
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("fine") && mouse }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(fn: typeof see) {
        if (first) see = fn;
        first = false;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  document.body.innerHTML = '<div class="iphone"></div><a class="btn"></a>';
});
afterEach(() => {
  stop();
  mouse = false;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const on = (sel: string) => document.querySelector(sel)!.classList.contains("glint-on");
const show = (sel: string, isIntersecting: boolean) =>
  see([{ target: document.querySelector(sel)!, isIntersecting }]);

it("stands still while a phone's page scrolls, then goes on", () => {
  stop = startAlive();
  show(".iphone", true);
  expect(on(".iphone")).toBe(true);
  dispatchEvent(new Event("scroll"));
  expect(on(".iphone")).toBe(false);
  /* one that comes on screen during the scroll waits too */
  show(".btn", true);
  expect(on(".btn")).toBe(false);
  vi.advanceTimersByTime(150);
  dispatchEvent(new Event("scroll"));
  vi.advanceTimersByTime(150);
  expect(on(".iphone")).toBe(false);
  show(".btn", false);
  vi.advanceTimersByTime(60);
  expect(on(".iphone")).toBe(true);
  expect(on(".btn")).toBe(false);
});

it("keeps going with a mouse", () => {
  mouse = true;
  stop = startAlive();
  show(".iphone", true);
  dispatchEvent(new Event("scroll"));
  expect(on(".iphone")).toBe(true);
});
