// @vitest-environment jsdom
// Loops on a phone hold still while the page scrolls and go on after; what plays once is left alone.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { holdLoops } from "./hold-loops";

let coarse = true;
let running: object[] = [];
let end = new AbortController();
const anim = (sel: string, iterations: number, pseudoElement: string | null = null) => ({
  playState: "running",
  effect: {
    target: document.querySelector(sel),
    pseudoElement,
    getTiming: () => ({ iterations }),
  },
});
const held = (sel: string) => document.querySelector(sel)!.getAttribute("data-held");
const scroll = () => dispatchEvent(new Event("scroll"));

beforeEach(() => {
  vi.useFakeTimers();
  coarse = true;
  end = new AbortController();
  vi.stubGlobal("matchMedia", () => ({ matches: coarse }));
  document.body.innerHTML =
    '<div id="ks"><i class="a"></i><b class="b"></b></div><u class="out"></u>';
  document.getAnimations = () => running as unknown as Animation[];
});
afterEach(() => {
  end.abort();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const start = () => holdLoops(document.getElementById("ks")!, end.signal);

it("holds the loops of the page, each part by itself, and lets them go when it settles", () => {
  running = [
    anim(".a", Infinity),
    anim(".a", Infinity, "::after"),
    anim(".b", 1),
    anim(".out", Infinity),
  ];
  start();
  scroll();
  expect(held(".a")).toBe("self after");
  expect(held(".b")).toBeNull();
  expect(held(".out")).toBeNull();
  vi.advanceTimersByTime(150);
  scroll();
  vi.advanceTimersByTime(150);
  expect(held(".a")).toBe("self after");
  vi.advanceTimersByTime(60);
  expect(held(".a")).toBeNull();
});

it("finds a loop that comes on screen during a long scroll", () => {
  running = [];
  start();
  scroll();
  running = [anim(".b", Infinity, "::before")];
  for (let t = 0; t < 450; t += 50) {
    vi.advanceTimersByTime(50);
    scroll();
  }
  expect(held(".b")).toBe("before");
});

it("lets go when the page is left, and does nothing with a mouse", () => {
  running = [anim(".a", Infinity)];
  start();
  scroll();
  end.abort();
  expect(held(".a")).toBeNull();
  coarse = false;
  end = new AbortController();
  start();
  scroll();
  expect(held(".a")).toBeNull();
});
