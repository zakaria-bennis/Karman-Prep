// @vitest-environment jsdom
// When the valley draws (engine.ts), with the landscape itself replaced by a stand-in: the light turns in under a
// second and turns back from where it is, and a canvas with no picture on it is never left over the photograph (a
// tester's corner cases, 2026-12-26: "press again while the background is transitioning", "switch while tab is
// hidden", "WebGL context is lost").
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const scene = vi.hoisted(() => ({
  days: [] as number[],
  draw(m: { day: number }) {
    this.days.push(m.day);
  },
  size() {},
  blank: () => false,
  finish() {},
  dispose() {},
  addLake: async () => false,
}));
vi.mock("./scene", () => ({ ValleyScene: { load: async () => scene } }));

import { SKY_TURN } from "@/lib/themes/sky-turn";
import { Flight } from "./engine";

let dark = false;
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
  dark = false;
  ready = vi.fn();
  lost = vi.fn();
  canvas = document.createElement("canvas");
  document.body.append(canvas);
  flight = new Flight(canvas, {
    still: () => false,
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
