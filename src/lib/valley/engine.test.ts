// @vitest-environment jsdom
// When the valley draws (engine.ts), with the landscape itself replaced by a stand-in: the light turns in under a
// second and turns back from where it is, and a canvas with no picture on it is never left over the photograph (a
// tester's corner cases, 2026-12-26: "press again while the background is transitioning", "switch while tab is
// hidden", "WebGL context is lost").
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const scene = vi.hoisted(() => ({
  days: [] as number[],
  times: [] as number[],
  /** Each new size of the canvas, in pixels. */
  sizes: [] as number[],
  canvas: null as HTMLCanvasElement | null,
  draw(m: { day: number; time: number }) {
    this.days.push(m.day);
    this.times.push(m.time);
  },
  line: { full: () => false, add() {} },
  size([w, h]: number[]) {
    if (this.canvas) Object.assign(this.canvas, { width: w, height: h });
    this.sizes.push(w * h);
  },
  blank: () => false,
  finish() {},
  dispose() {},
  addLake: async () => false,
}));
vi.mock("./scene", () => ({ ValleyScene: { load: async () => scene } }));

import { SKY_TURN } from "@/lib/themes/sky-turn";
import { Flight } from "./engine";

let dark = false;
let still = false;
let ready: ReturnType<typeof vi.fn<() => void>>;
let lost: ReturnType<typeof vi.fn<() => void>>;
let canvas: HTMLCanvasElement;
let flight: Flight;

/** Lets `ms` of pictures go by, one every 16 ms as a screen does. */
const run = (ms: number) => vi.advanceTimersByTime(ms);

beforeEach(async () => {
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "Date"],
  });
  vi.stubGlobal("matchMedia", () => ({ matches: false }) as MediaQueryList);
  scene.days = [];
  scene.times = [];
  scene.sizes = [];
  scene.canvas = null;
  dark = still = false;
  ready = vi.fn();
  lost = vi.fn();
  canvas = document.createElement("canvas");
  document.body.append(canvas);
  flight = new Flight(canvas, {
    still: () => still,
    night: () => dark,
    onReady: ready,
    onLost: lost,
    rest: 0,
  });
  expect(await flight.start()).toBe(true);
  run(100);
});
afterEach(() => {
  flight.dispose();
  canvas.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("turns the light in under a second when the mode changes", () => {
  expect(ready).toHaveBeenCalledOnce();
  expect(scene.days.at(-1)).toBe(1);
  dark = true;
  flight.wake();
  run(SKY_TURN / 2);
  /* most of the turn is in its first frames (sky-turn.ts) */
  expect(scene.days.at(-1)).toBeGreaterThan(0);
  expect(scene.days.at(-1)).toBeLessThan(0.5);
  run(SKY_TURN / 2 + 100);
  expect(scene.days.at(-1)).toBe(0);
  expect(SKY_TURN).toBeLessThan(1000);
});

it("turns back from where it is when the switch is pressed again on the way", () => {
  dark = true;
  flight.wake();
  run(SKY_TURN / 2);
  const from = scene.days.length;
  dark = false;
  flight.wake();
  run(SKY_TURN + 100);
  const back = scene.days.slice(from - 1);
  /* no jump: each picture is close to the one before, and the light only rises */
  for (let i = 1; i < back.length; i++) {
    expect(Math.abs(back[i] - back[i - 1])).toBeLessThan(0.3);
    expect(back[i]).toBeGreaterThanOrEqual(back[i - 1] - 1e-9);
  }
  expect(back.at(-1)).toBe(1);
});

it("ends in the chosen mode when the switch was pressed just as the tab was hidden", () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  dark = true;
  flight.wake();
  run(3000);
  /* nothing is drawn while nobody can see it */
  expect(scene.days.at(-1)).toBe(1);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  run(SKY_TURN + 200);
  expect(scene.days.at(-1)).toBe(0);
  hidden.mockRestore();
});

it("says so when the graphics card takes the picture away, draws nothing, and comes back when it can", () => {
  canvas.dispatchEvent(new Event("webglcontextlost"));
  expect(lost).toHaveBeenCalledOnce();
  const before = scene.days.length;
  run(500);
  expect(scene.days.length).toBe(before);
  expect(ready).toHaveBeenCalledOnce();
  canvas.dispatchEvent(new Event("webglcontextrestored"));
  run(100);
  expect(scene.days.length).toBeGreaterThan(before);
  expect(ready).toHaveBeenCalledTimes(2);
});

it("slows down and ends in the one picture chosen for resting when motion is held, and sets off from it again", () => {
  run(2000);
  still = true;
  flight.wake();
  const from = scene.times.length;
  run(1200);
  const slowing = scene.times.slice(from);
  const steps = slowing.slice(1).map((t, i) => t - slowing[i]);
  /* not one leap on the way, and each step about as short as the one before or shorter */
  expect(slowing.length).toBeGreaterThan(20);
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
  expect(steps.at(-1)!).toBeLessThan(steps[1] * 0.3);
  run(1500);
  expect(scene.times.at(-1)).toBe(40);
  const held = scene.times.length;
  run(3000);
  expect(scene.times.length).toBe(held);

  still = false;
  flight.wake();
  run(1800);
  const going = scene.times.slice(held);
  expect(going[0]).toBeGreaterThanOrEqual(40);
  expect(going[0]).toBeLessThan(40.02);
  expect(going.at(-1)!).toBeGreaterThan(40.5);
  for (let i = 1; i < going.length; i++) expect(going[i] - going[i - 1]).toBeLessThan(0.07);
});

it("shows the resting picture at once to someone who asked for less motion beforehand", async () => {
  flight.dispose();
  still = true;
  scene.times = [];
  flight = new Flight(canvas, { still: () => still, night: () => dark, rest: 0 });
  await flight.start();
  run(100);
  expect(scene.times).toEqual([40]);
});

/** A phone: a canvas with a size, and a page three screens long under a finger. */
async function phone(rest?: number) {
  flight.dispose();
  vi.stubGlobal("matchMedia", () => ({ matches: true }) as MediaQueryList);
  vi.stubGlobal("devicePixelRatio", 3);
  Object.defineProperties(canvas, {
    clientWidth: { value: 440, configurable: true },
    clientHeight: { value: 956, configurable: true },
  });
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(innerHeight * 4);
  scene.canvas = canvas;
  vi.stubGlobal("scrollY", 0);
  flight = new Flight(canvas, { still: () => false, night: () => dark, rest });
  await flight.start();
  run(1000);
}
/** The page moves by `step` with every picture of the screen, for `ms`. */
function scroll(ms: number, step = 20) {
  for (let t = 0; t < ms; t += 16) {
    vi.stubGlobal("scrollY", scrollY + step);
    dispatchEvent(new Event("scroll"));
    run(16);
  }
}

it("holds a resting page's picture while a phone scrolls it, and goes on from the same moment", async () => {
  await phone(0);
  const before = scene.days.length;
  scroll(800);
  expect(scene.days.length).toBeLessThanOrEqual(before + 1);
  const held = scene.times.at(-1)!;
  run(400);
  const after = scene.times.slice(scene.times.indexOf(held) + 1);
  expect(after.length).toBeGreaterThan(2);
  /* the snow does not leap over the time it stood still */
  expect(after[0] - held).toBeLessThan(0.12);
});

it("still turns the light while a phone scrolls a resting page", async () => {
  await phone(0);
  dark = true;
  flight.wake();
  scroll(SKY_TURN + 100);
  expect(scene.days.at(-1)).toBe(0);
});

it("flies with fewer pixels while a phone scrolls, and is sharp again once it has settled", async () => {
  await phone();
  const sharp = canvas.width * canvas.height;
  /* at rest it has all the pixels a phone ever had */
  expect(sharp).toBeGreaterThan(890_000);
  const before = scene.days.length;
  scroll(600);
  expect(scene.days.length).toBeGreaterThan(before + 25);
  expect(canvas.width * canvas.height).toBeLessThan(sharp * 0.85);
  const changes = scene.sizes.length;
  run(3000);
  expect(canvas.width * canvas.height).toBeGreaterThanOrEqual(sharp);
  /* one change of size, not one after another */
  expect(scene.sizes.length).toBeLessThanOrEqual(changes + 2);
});

it("does not hold a picture of the wrong shape: a turned phone is drawn again", async () => {
  await phone(0);
  scroll(200);
  const before = scene.days.length;
  Object.defineProperties(canvas, {
    clientWidth: { value: 956, configurable: true },
    clientHeight: { value: 440, configurable: true },
  });
  scroll(200);
  expect(scene.days.length).toBeGreaterThan(before);
  expect(canvas.width).toBeGreaterThan(canvas.height);
});
