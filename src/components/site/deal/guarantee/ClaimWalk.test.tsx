// @vitest-environment jsdom
// The infographic on the guarantee page starts by itself the moment it is in view, goes on by itself, plays again after
// it has been off the screen, and stays with a step somebody chose (founder, 2026-12-31).
import { readFileSync } from "node:fs";
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ClaimWalk, type WalkWords } from "./ClaimWalk";
import { PlanChoice } from "./choice";

type Seen = (entries: Partial<IntersectionObserverEntry>[]) => void;
let looks: { seen: Seen; of: Element[] }[] = [];
let phone = false;
beforeEach(() => {
  vi.useFakeTimers();
  looks = [];
  phone = false;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      me;
      constructor(seen: Seen) {
        this.me = { seen, of: [] as Element[] };
        looks.push(this.me);
      }
      observe = (el: Element) => void this.me.of.push(el);
      disconnect = () => void (looks = looks.filter((l) => l !== this.me));
    }
  );
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: q.includes("900px") && phone,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const three = ["send", "session", "sat"] as const;
const steps = three.map((scene) => ({ title: scene, text: "", scene }));
const names = Object.fromEntries(
  "start day days classes sessions tests practice daily exams sat score"
    .split(" ")
    .map((n) => [n, n])
);
const part = { value: "9 of 10", share: 0.9 };
const words = {
  title: "How",
  tabs: { label: "Plan", names: ["Cohort", "Private", "Pro"] },
  steps: { group: steps, p20: steps, pro: steps },
  notes: { group: "", p20: "", pro: "" },
  ends: { group: 1300, p20: 1300, pro: 1300 },
  scene: {
    start: 1180,
    names,
    classes: part,
    practice: part,
    tests: 9,
    days: 30,
    dailyShare: part,
    exams: 10,
  },
} as unknown as WalkWords;

const show = () =>
  render(
    <PlanChoice>
      <ClaimWalk words={words} />
    </PlanChoice>
  ).container;
/** The picture of step `i` comes `share` of the way onto the screen. */
const see = (share: number, i = 0) =>
  act(() =>
    looks.forEach((l) =>
      l.seen([{ target: l.of[i], isIntersecting: share > 0, intersectionRatio: share }])
    )
  );
const here = (box: Element) =>
  [...box.querySelectorAll(".gw-card")].findIndex((c) => c.hasAttribute("data-here"));

it("waits until it is in view, then starts by itself and goes on", () => {
  const box = show();
  see(0.1);
  expect(here(box)).toBe(-1);
  see(0.45);
  expect(here(box)).toBe(0);
  act(() => void vi.advanceTimersByTime(3500));
  expect(here(box)).toBe(1);
});

it("holds while it is off the screen, and starts again when it is back", () => {
  const box = show();
  see(1);
  act(() => void vi.advanceTimersByTime(3500));
  see(0);
  act(() => void vi.advanceTimersByTime(20_000));
  expect(here(box)).toBe(1);
  see(0.5);
  expect(here(box)).toBe(0);
});

it("stays with a step somebody chose, and plays that one again", () => {
  const box = show();
  see(1);
  fireEvent.click(box.querySelectorAll(".gw-card button")[2]!);
  act(() => void vi.advanceTimersByTime(20_000));
  const picture = box.querySelectorAll(".gw-card")[2]!.querySelector("svg");
  see(0);
  see(1);
  expect(here(box)).toBe(2);
  expect(box.querySelectorAll(".gw-card")[2]!.querySelector("svg")).not.toBe(picture);
});

it("a press on a plan starts that plan at once", () => {
  const box = show();
  see(1);
  act(() => void vi.advanceTimersByTime(3500));
  fireEvent.click([...box.querySelectorAll("button")].find((b) => b.textContent === "Pro")!);
  see(1);
  expect(here(box)).toBe(0);
});

it("on a phone each picture plays as it comes into view", () => {
  phone = true;
  const box = show();
  see(1, 1);
  expect(box.querySelectorAll(".gw-card")[1]!.hasAttribute("data-on")).toBe(true);
  expect(box.querySelectorAll(".gw-card")[0]!.hasAttribute("data-on")).toBe(false);
});

it("the first movement of a step never waits", () => {
  const css = readFileSync("src/app/(site)/styles/guarantee-walk.css", "utf8");
  for (const move of ["gw-hand-in", "gw-raise", "gw-write", "gw-lift"])
    expect(css).toMatch(new RegExp(`animation: ${move} [^;]* 0\\.05s( both| 3);`));
});
