// The Rewards carousel stands round a flat oval (founder, 2026-12-24): the middle card nearest, none over another.
import { expect, it } from "vitest";
import { FAR, offset, oval, spot } from "./oval";

const wide = oval(790, 118);
const phone = oval(330, 118);

it("brings the card in front closest and sends the others back, more with every card", () => {
  for (const shape of [wide, phone]) {
    const depth = [0, 1, 2, 3]
      .map((d) => spot(d, shape))
      .filter((s) => s !== null && s.seen > 0) as NonNullable<ReturnType<typeof spot>>[];
    expect(depth.length).toBeGreaterThan(1);
    expect(depth[0]).toMatchObject({ x: 0, z: 0, turn: 0, shade: 0, seen: 1 });
    depth.slice(1).forEach((s, i) => {
      expect(s.z).toBeLessThan(depth[i].z);
      expect(s.order).toBeLessThan(depth[i].order);
      expect(s.x).toBeGreaterThan(depth[i].x);
    });
  }
});

it("is the same on both sides, and lets a card go once it is round the side", () => {
  const [left, right] = [spot(-2, wide)!, spot(2, wide)!];
  expect(left.x).toBeCloseTo(-right.x);
  expect(left.turn).toBeCloseTo(-right.turn);
  expect(left.z).toBeCloseTo(right.z);
  expect(spot(20, wide)).toBeNull();
});

it("meets the last card again beside the first", () => {
  expect(offset(60, 0, 61)).toBe(-1);
  expect(offset(0, 60, 61)).toBe(1);
  expect(offset(3, 63.5, 61)).toBeCloseTo(0.5);
  // a few cards do not go round
  expect(offset(0, 4, 0)).toBe(-4);
});

it("hardly lets a card cover the next, all the way to where they fade, on a phone too", () => {
  for (const shape of [wide, phone])
    for (let turned = 0; turned < 1; turned += 0.1) {
      const cards = [-1, 0, 1, 2, 3, 4]
        .map((d) => spot(d - turned, shape))
        .filter((s) => s !== null);
      const edges = cards
        .filter((s) => s.seen > 0.5)
        .map((s) => {
          const a = (s.turn * Math.PI) / 180;
          return [-1, 1].map((side) => {
            const x = s.x + (side * shape.card * Math.cos(a)) / 2;
            const z = s.z - (side * shape.card * Math.sin(a)) / 2;
            return (x * FAR) / (FAR - z);
          });
        });
      expect(edges.length).toBeGreaterThan(1);
      edges
        .slice(1)
        .forEach(([left], i) => expect(left).toBeGreaterThan(edges[i][1] - shape.card * 0.06));
    }
});

it("stands even before it has a size", () => {
  expect(Number.isFinite(spot(1, oval(0, 0))!.x)).toBe(true);
});
