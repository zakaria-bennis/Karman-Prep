import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { GRID, gridHeights, heightAt, look, middle } from "./land";

const heights = gridHeights(new Uint8Array(inflateSync(readFileSync("public/valley/height.bin"))));

describe("the valley's land", () => {
  it("unpacks every height, all within the mountains' own range", () => {
    expect(heights).toHaveLength(GRID.w * GRID.h);
    let low = Infinity;
    let high = -Infinity;
    for (const h of heights) {
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
    expect(low).toBeGreaterThan(-1.5);
    expect(high).toBeGreaterThan(5);
    expect(high).toBeLessThan(8);
  });

  it("refuses a file cut short", () => {
    expect(() => gridHeights(new Uint8Array(100))).toThrow("wrong size");
  });

  it("is a valley: the floor is low all the way, with mountains on both sides", () => {
    for (let y = 0; y <= 40; y += 0.5) {
      const floor = heightAt(heights, middle(y), y);
      expect(floor).toBeLessThan(-0.4);
      for (const side of [-1, 1]) {
        const wall = Math.max(
          ...[4, 5, 6, 7, 8].map((x) => heightAt(heights, middle(y) + side * x, y))
        );
        expect(wall).toBeGreaterThan(floor + 1);
      }
    }
  });

  it("flies clear of the ground, always forward, with no jump", () => {
    let before = look(heights, 0, 0, [0, 0]).eye;
    for (let p = 0.002; p <= 1; p += 0.002) {
      const { eye } = look(heights, p, 0, [0, 0]);
      expect(eye[2] - heightAt(heights, eye[0], eye[1])).toBeGreaterThan(0.5);
      expect(eye[1]).toBeGreaterThan(before[1]);
      expect(Math.hypot(...eye.map((v, i) => v - before[i]))).toBeLessThan(0.12);
      before = eye;
    }
  });
});
