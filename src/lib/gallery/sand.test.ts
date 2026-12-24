import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { numbers } from "./files";
import { lasts, placed, read, unpackRun } from "./machine";
import type { SandRun } from "./sand";

const open = (name: string) =>
  new Uint8Array(inflateSync(readFileSync(`public/gallery/${name}.bin`))).buffer;
const run = unpackRun<SandRun>(open("retrieval-run"));
const { size, maps } = numbers(open("retrieval-heights"));
const ROUND = 2 * Math.PI;
/** How much the sand rises and falls, in millimeters. */
const relief = (a: Float32Array) =>
  1000 * Math.sqrt(a.reduce((sum, v) => sum + v * v, 0) / a.length);

describe("the recall sculpture", () => {
  it("gives both trays the same time before the wind", () => {
    const still = run.notes.gust[0] - 0.5;
    expect(read(run, "raked", still)).toBeCloseTo(3 * ROUND, 2);
    expect(read(run, "rolled", still)).toBeCloseTo(5 * ROUND, 2);
    expect(read(run, "raked", 0.5)).toBeCloseTo(0, 2);
  });

  it("leaves a faint trace of the rings and most of the path, as the week did", () => {
    const rings = relief(maps.blown_rings) / relief(maps.raked);
    const path = relief(maps.blown_path) / relief(maps.deep);
    expect(rings).toBeGreaterThan(0.08);
    expect(rings).toBeLessThan(0.42);
    expect(path).toBeGreaterThan(0.7);
  });

  it("keeps the ball in its tray, and each round quicker than the last", () => {
    const [mx, , mz] = run.parts["sand-right"].at;
    let last = 0;
    let before = Infinity;
    for (let n = 1; n <= 5; n++) {
      let sec = last;
      while (read(run, "rolled", sec) < n * ROUND - 0.02) sec += 0.02;
      /* the last one slows to a stop */
      if (n > 1 && n < 5) expect(sec - last).toBeLessThan(before);
      before = sec - last;
      last = sec;
    }
    for (let sec = 0; sec < lasts(run); sec += 0.1) {
      const [x, , z] = placed(run, "ball", sec);
      expect(Math.hypot(x - mx, z - mz)).toBeLessThan(run.notes.tray);
    }
  });

  it("runs the path again after the wind, and only the ball does", () => {
    expect(read(run, "rolled", lasts(run))).toBeCloseTo(7 * ROUND, 2);
    expect(read(run, "raked", lasts(run))).toBeCloseTo(3 * ROUND, 2);
    expect(size * size).toBe(maps.deep.length);
  });
});
