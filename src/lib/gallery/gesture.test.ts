import { describe, expect, it } from "vitest";
import { Steps, Swipe, Wheel, pressed } from "./gesture";

/** Feeds a wheel with one event every `every` milliseconds and adds up the steps. */
const roll = (wheel: Wheel, deltas: number[], from = 0, every = 16) =>
  deltas.reduce((n, d, i) => n + wheel.turn(d, from + i * every), 0);
/** A trackpad's flick: quickly up to its peak, then a long momentum. */
const flick = (peak: number) => [
  ...[0.1, 0.3, 0.7, 1].map((k) => k * peak),
  ...Array.from({ length: 80 }, (_, i) => Math.max(1, peak * Math.exp(-i / 16))),
];

describe("one gesture, one step", () => {
  it("counts a flick once, however strong and however long its momentum", () => {
    for (const peak of [8, 40, 160, 600]) expect(roll(new Wheel(), flick(peak))).toBe(1);
  });

  it("counts a mouse wheel turned without a pause once, and each notch with a pause", () => {
    expect(roll(new Wheel(), Array(12).fill(120), 0, 40)).toBe(1);
    expect(roll(new Wheel(), Array(4).fill(120), 0, 400)).toBe(4);
  });

  it("hears a new flick on top of the last one's momentum", () => {
    const wheel = new Wheel();
    const first = flick(120).slice(0, 50);
    expect(roll(wheel, first)).toBe(1);
    expect(roll(wheel, flick(120), first.length * 16)).toBe(1);
  });

  it("is not fooled by an uneven momentum or a brush of the trackpad", () => {
    const uneven = flick(90).map((d, i) => d * (i % 2 ? 1 : 0.7));
    expect(roll(new Wheel(), uneven)).toBe(1);
    expect(roll(new Wheel(), [1, 1, 1])).toBe(0);
  });

  it("takes a flick held up by a busy page for the same flick", () => {
    const wheel = new Wheel();
    expect(roll(wheel, flick(60).slice(0, 20))).toBe(1);
    expect(wheel.turn(300, 320 + 420, 700)).toBe(0);
    expect(roll(wheel, flick(60).slice(45), 760)).toBe(0);
  });

  it("tells back from forward", () => {
    const wheel = new Wheel();
    expect(roll(wheel, flick(60).slice(0, 20))).toBe(1);
    expect(roll(wheel, flick(-60).slice(0, 20).reverse(), 320)).toBe(-1);
  });

  it("counts a finger once from down to up, up or to the left as forward", () => {
    const swipe = new Swipe();
    const drag = (...to: [number, number][]) => to.reduce((n, [x, y]) => n + swipe.move(x, y), 0);
    swipe.down(200, 600, 1);
    expect(drag([200, 595], [201, 560], [202, 300], [202, 40])).toBe(1);
    swipe.down(200, 600, 1);
    expect(drag([150, 604], [20, 610])).toBe(1);
    swipe.down(200, 300, 1);
    expect(drag([200, 420], [200, 700])).toBe(-1);
    swipe.down(200, 600, 2);
    expect(drag([200, 100])).toBe(0);
  });

  it("knows the keys", () => {
    const key = (k: string, more = {}) =>
      pressed({ key: k, shiftKey: false, altKey: false, metaKey: false, ctrlKey: false, ...more });
    for (const k of ["ArrowRight", "ArrowDown", "PageDown", " "]) expect(key(k)).toBe(1);
    for (const k of ["ArrowLeft", "ArrowUp", "PageUp"]) expect(key(k)).toBe(-1);
    expect(key(" ", { shiftKey: true })).toBe(-1);
    expect(key("ArrowRight", { metaKey: true })).toBe(0);
    expect(key("a")).toBe(0);
  });
});

describe("the steps", () => {
  it("go on and back, but never back past the opening", () => {
    const s = new Steps(8);
    expect(s.ask(-1, 0)).toBeNull();
    expect(s.goal).toBe(0);
    s.ask(1, 0);
    s.ask(1, 0);
    expect(s.ask(-1, 0)).toBe("walk");
    expect(s.goal).toBe(1);
  });

  it("lead out past the last exhibit, but only for a visitor who stands at it", () => {
    const s = new Steps(8, 7);
    expect(s.ask(1, 0)).toBe("walk");
    expect(s.ask(1, 0.3)).toBeNull();
    expect(s.arrive(0.05)).toBe(false);
    expect(s.goal).toBe(8);
    expect(s.ask(1, 0)).toBe("out");
    expect(s.ask(-1, 0)).toBe("walk");
    expect(s.goal).toBe(7);
  });

  it("make one move at a time: an early gesture is let go, a later one waits for the visitor to arrive", () => {
    const s = new Steps(8);
    expect(s.ask(1, 0)).toBe("walk");
    expect(s.ask(1, 0.8)).toBeNull();
    expect(s.arrive(0.05)).toBe(false);
    expect(s.goal).toBe(1);
    expect(s.ask(1, 0.05)).toBe("walk");
    expect(s.ask(1, 0.3)).toBeNull();
    expect(s.ask(1, 0.2)).toBeNull();
    expect(s.arrive(0.2)).toBe(false);
    expect(s.arrive(0.08)).toBe(true);
    expect(s.goal).toBe(3);
    expect(s.arrive(0)).toBe(false);
  });
});
