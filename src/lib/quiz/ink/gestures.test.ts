import { describe, expect, it } from "vitest";
import { strokesUnder, TwoFingerTap } from "./gestures";

const line = (id: number, y: number) => ({
  id,
  points: [
    { x: 0, y },
    { x: 100, y },
  ],
});

describe("strokesUnder", () => {
  it("finds only the strokes the eraser touches", () => {
    const strokes = [line(1, 0), line(2, 50), line(3, 100)];
    expect(strokesUnder(strokes, [{ x: 50, y: 48 }], 10)).toEqual([2]);
    expect(strokesUnder(strokes, [{ x: 50, y: 25 }], 10)).toEqual([]);
  });
  it("catches a stroke a fast sweep crosses between two samples", () => {
    const strokes = [line(1, 50)];
    const sweep = [
      { x: 50, y: 0 },
      { x: 50, y: 100 },
    ];
    expect(strokesUnder(strokes, sweep, 4)).toEqual([1]);
  });
  it("erases a single dot", () => {
    expect(strokesUnder([{ id: 7, points: [{ x: 5, y: 5 }] }], [{ x: 8, y: 5 }], 6)).toEqual([7]);
  });
  it("has nothing to say about an empty path", () => {
    expect(strokesUnder([line(1, 0)], [], 10)).toEqual([]);
  });
});

describe("TwoFingerTap", () => {
  it("is two fingers down and up, quickly", () => {
    const tap = new TwoFingerTap();
    tap.down(1, 10, 10, 0);
    tap.down(2, 60, 10, 20);
    expect(tap.up(1, 120)).toBe(false);
    expect(tap.up(2, 140)).toBe(true);
  });
  it("is not one finger", () => {
    const tap = new TwoFingerTap();
    tap.down(1, 10, 10, 0);
    expect(tap.up(1, 80)).toBe(false);
  });
  it("is not a two-finger scroll", () => {
    const tap = new TwoFingerTap();
    tap.down(1, 10, 10, 0);
    tap.down(2, 60, 10, 10);
    tap.move(1, 10, 60);
    tap.up(1, 100);
    expect(tap.up(2, 110)).toBe(false);
  });
  it("is not a long rest of two fingers, nor three fingers", () => {
    const slow = new TwoFingerTap();
    slow.down(1, 0, 0, 0);
    slow.down(2, 50, 0, 10);
    slow.up(1, 900);
    expect(slow.up(2, 910)).toBe(false);
    const three = new TwoFingerTap();
    three.down(1, 0, 0, 0);
    three.down(2, 50, 0, 5);
    three.down(3, 90, 0, 9);
    three.up(1, 50);
    three.up(2, 60);
    expect(three.up(3, 70)).toBe(false);
  });
  it("starts clean after each gesture", () => {
    const tap = new TwoFingerTap();
    tap.down(1, 0, 0, 0);
    tap.down(2, 50, 0, 10);
    tap.move(2, 50, 90);
    tap.up(1, 40);
    tap.up(2, 50);
    tap.down(1, 0, 0, 1000);
    tap.down(2, 50, 0, 1010);
    tap.up(1, 1080);
    expect(tap.up(2, 1090)).toBe(true);
  });
});
