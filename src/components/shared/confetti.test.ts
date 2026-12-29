// @vitest-environment jsdom
import gsap from "gsap";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { confetti } from "./confetti";

let less = false;
beforeEach(() => {
  less = false;
  vi.stubGlobal("matchMedia", () => ({ matches: less }));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.replaceChildren();
});

const box = () => document.body.appendChild(document.createElement("div"));

it.each(["calendar", "ending"] as const)(
  "%s: every piece is on the page before the first is measured and moved",
  (look) => {
    const host = box();
    const onPage: number[] = [];
    const real = gsap.timeline.bind(gsap);
    vi.spyOn(gsap, "timeline").mockImplementation((vars) => {
      onPage.push(host.children.length);
      return real(vars);
    });
    const clear = confetti(host, { look, pieces: 12 });
    expect(onPage).toEqual(Array(12).fill(12));
    clear?.();
    expect(host.children).toHaveLength(0);
  }
);

it("waits its moment, and never comes if the screen is left before", () => {
  vi.useFakeTimers();
  const host = box();
  confetti(host, { look: "ending", pieces: 5, after: 1 });
  expect(host.children).toHaveLength(0);
  vi.advanceTimersByTime(1000);
  expect(host.children).toHaveLength(5);
  const left = box();
  confetti(left, { look: "ending", pieces: 5, after: 1 })?.();
  vi.advanceTimersByTime(2000);
  expect(left.children).toHaveLength(0);
});

it("throws nothing for someone who asked for less motion", () => {
  less = true;
  const host = box();
  confetti(host, { look: "calendar", pieces: 5 });
  expect(host.children).toHaveLength(0);
});
