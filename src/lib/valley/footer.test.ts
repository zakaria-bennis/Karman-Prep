// @vitest-environment jsdom
// On the way down to the footer's lake (engine.ts), with the landscape itself replaced by a stand-in: nothing may hold a
// picture up while the word comes up, or it comes up in steps (founder, 2026-12-31: "very choppy").
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Moment } from "./scene";

const scene = vi.hoisted(() => ({
  lakeReady: false,
  rising: false,
  risen: false,
  /** When something held the page up, and what. */
  held: [] as { at: number; what: "size" | "wait" | "rehearse" | "piece" }[],
  moments: [] as { at: number; down: number; still: boolean; left: number; behind: number }[],
  /** How long a picture of the lake takes, in ms. */
  slow: 0,
  spend: (_ms: number) => {},
  asked: 0,
  draw(m: Moment) {
    const { down = 0, still = false, left = 0, behind = 0 } = m.foot ?? {};
    this.moments.push({ at: performance.now(), down, still, left, behind });
  },
  canvas: null as HTMLCanvasElement | null,
  /** The most the valley's own picture has had room for. */
  room: 0,
  /** How many pixels the valley was last drawn with. */
  pixels: 0,
  /** As in scene.ts: a canvas of another size is made anew, and so is a picture with no room, or far too much. */
  size([w, h]: number[], [width, height]: number[], [roomW, roomH]: number[]) {
    const { canvas } = this;
    const most = roomW * roomH;
    this.pixels = w * h;
    const fits = most <= this.room && this.room <= 2 * most;
    if (canvas?.width === width && canvas.height === height && fits) return;
    this.room = most;
    if (canvas) Object.assign(canvas, { width, height });
    this.held.push({ at: performance.now(), what: "size" });
  },
  /** The card has as many pictures as it may have. */
  full: false,
  line: { full: (): boolean => scene.full, add() {} },
  finish() {
    this.held.push({ at: performance.now(), what: "wait" });
  },
  rehearse() {
    this.held.push({ at: performance.now(), what: "rehearse" });
    this.spend(this.slow);
  },
  pieces() {
    return Array.from({ length: 5 }, () => () => {
      this.held.push({ at: performance.now(), what: "piece" });
      return false;
    });
  },
  /** How long the graphics card takes with what it was given. */
  behind: 0,
  through() {
    return new Promise<void>((go) => (this.behind ? setTimeout(go, this.behind) : go()));
  },
  blank: () => false,
  dispose() {},
  addLake() {
    this.asked = performance.now();
    return Promise.resolve(true);
  },
}));
vi.mock("./scene", () => ({ ValleyScene: { load: async () => scene } }));

import { Flight } from "./engine";

const TALL = 900;
const PAGE = 10 * TALL;
let flight: Flight;
let lake: ReturnType<typeof vi.fn<(drawn: boolean) => void>>;
let now = 0;

/** Lets `ms` of pictures go by, one every 16 ms as a screen does, with the page scrolled by `to` meanwhile. */
async function run(ms: number, to?: (t: number) => number) {
  for (let t = 0; t < ms; t += 16) {
    if (to) {
      vi.stubGlobal("scrollY", to(t));
      dispatchEvent(new Event("scroll"));
    }
    await vi.advanceTimersByTimeAsync(16);
  }
}

beforeEach(async () => {
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "Date"],
  });
  vi.stubGlobal("matchMedia", () => ({ matches: false }) as MediaQueryList);
  vi.stubGlobal("devicePixelRatio", 2);
  vi.stubGlobal("innerHeight", TALL);
  vi.stubGlobal("innerWidth", 1440);
  vi.stubGlobal("scrollY", 0);
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(PAGE);
  Object.assign(scene, {
    lakeReady: false,
    rising: false,
    held: [],
    moments: [],
    slow: 0,
    room: 0,
    full: false,
  });
  scene.asked = 0;
  scene.spend = (ms) => vi.advanceTimersByTime(ms);
  lake = vi.fn();
  const canvas = document.createElement("canvas");
  Object.defineProperties(canvas, { clientWidth: { value: 1440 }, clientHeight: { value: TALL } });
  scene.canvas = canvas;
  flight = new Flight(canvas, {
    still: () => false,
    night: () => true,
    room: document.createElement("div"),
    onLake: lake,
  });
  await flight.start();
  now = performance.now();
});
afterEach(() => {
  flight.dispose();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const END = PAGE - TALL;

it("makes the lake ready while the visitor reads, long before the footer", async () => {
  await run(1000);
  expect(scene.asked).toBe(0);
  await run(1500);
  expect(scene.asked).toBeGreaterThan(now);
  expect(lake).toHaveBeenCalledWith(true);
});

it("does not begin on it in the middle of a scroll far from the footer", async () => {
  await run(4000, (t) => t / 4);
  expect(scene.asked).toBe(0);
});

it("holds nothing up while the word comes up", async () => {
  await run(4000);
  /* to the end in 0.6 s; the letters are on their way for the next 2.3 */
  await run(600, (t) => (END * t) / 600);
  scene.rising = true;
  const from = performance.now();
  await run(3000, () => END);
  expect(scene.held.filter((h) => h.at > from)).toEqual([]);
  expect(scene.moments.filter((m) => m.at > from).length).toBeGreaterThan(170);
  expect(scene.moments.at(-1)?.down).toBe(1);
});

it("gives nothing a new size on a quick way down, once the lake is ready", async () => {
  await run(4000);
  const from = performance.now();
  await run(600, (t) => (END * t) / 600);
  await run(1000, () => END);
  expect(scene.held.filter((h) => h.at > from && h.what === "size")).toEqual([]);
});

it("nor when the valley grew sharper than the lake while the visitor read", async () => {
  /* this lake is slow to draw, and the valley is not */
  scene.slow = 30;
  await run(30_000);
  const from = performance.now();
  const before = scene.pixels;
  expect(before).toBeGreaterThan(2_600_000);
  await run(600, (t) => (END * t) / 600);
  await run(1000, () => END);
  expect(scene.pixels).toBeLessThan(before / 2);
  expect(scene.held.filter((h) => h.at > from && h.what === "size")).toEqual([]);
});

it("leaves its own pictures out while the card is behind, and goes on when it is not", async () => {
  await run(4000);
  await run(600, (t) => (END * t) / 600);
  scene.full = true;
  const before = scene.moments.length;
  await run(200, () => END);
  expect(scene.moments).toHaveLength(before);
  scene.full = false;
  await run(200, () => END);
  expect(scene.moments.length).toBeGreaterThan(before + 8);
});

it("draws fewer pixels while the view rushes by, and every one on a slow way down", async () => {
  await run(4000, () => END - TALL * 1.3);
  await run(3000);
  const all = scene.pixels;
  let least = all;
  const look = (to: (t: number) => number) => (t: number) => {
    least = Math.min(least, scene.pixels);
    return to(t);
  };
  await run(
    4500,
    look((t) => END - TALL * 1.3 * (1 - t / 4500))
  );
  await run(
    300,
    look(() => END)
  );
  expect(least).toBe(all);
  await run(2000, () => 0);
  await run(
    600,
    look((t) => (END * t) / 600)
  );
  expect(least).toBeLessThan(all / 2);
  await run(1500, () => END);
  expect(scene.pixels).toBe(all);
});

it("makes the lake ready a piece at a time, before anyone sees it, and never in a scroll", async () => {
  while (!scene.held.some((h) => h.what === "piece")) await run(16);
  expect(lake).not.toHaveBeenCalled();
  const from = performance.now();
  const before = scene.held.length;
  /* the visitor scrolls on in the middle of it */
  await run(800, (t) => 100 + t / 4);
  const lakes = scene.held.slice(before).filter((h) => h.what === "piece" || h.what === "rehearse");
  expect(lakes.filter((h) => h.at > from + 40)).toEqual([]);
  await run(4000);
  const said = scene.held.map((h) => h.what);
  expect(said.filter((w) => w === "piece")).toHaveLength(5);
  expect(said.lastIndexOf("piece")).toBeLessThan(said.indexOf("rehearse"));
  /* one thing in one picture */
  const times = scene.held.filter((h) => h.what === "piece").map((h) => h.at);
  for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(16);
  expect(lake).toHaveBeenCalledWith(true);
});

it("does not keep a slow card waiting for one piece after another", async () => {
  scene.behind = 400;
  await run(6000);
  const times = scene.held.filter((h) => h.what === "piece").map((h) => h.at);
  expect(times).toHaveLength(5);
  expect(new Set(times).size).toBe(2);
});

it("finds how sharp the lake may be before it is seen", async () => {
  scene.slow = 30;
  await run(6000);
  const tries = scene.held.filter((h) => h.what === "rehearse").length;
  expect(tries).toBeGreaterThan(3);
  expect(scene.moments.every((m) => m.down === 0)).toBe(true);
});

it("only a picture that stands still is asked for a word that stands", async () => {
  await run(4000);
  await run(600, (t) => (END * t) / 600);
  await run(1000, () => END);
  /* the picture kept of the page as it is left (lib/gallery/way.ts) */
  flight.picture();
  expect(scene.moments.some((m) => m.still)).toBe(false);
});
