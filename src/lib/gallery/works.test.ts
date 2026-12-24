import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { numbers } from "./files";
import { lasts, placed, unpackRun, type PartsRun } from "./machine";
import type { SlatesRun } from "./slates";

const open = (name: string) =>
  new Uint8Array(inflateSync(readFileSync(`public/gallery/${name}.bin`))).buffer;
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7];

describe("the two crows", () => {
  const run = unpackRun<PartsRun>(open("mixed-run"));
  const end = lasts(run);
  /** How far a lid has turned from where it was at the start, in degrees. */
  const swung = (name: string, sec: number) => {
    const a = placed(run, name, 0).slice(3);
    const b = placed(run, name, sec).slice(3);
    const dot = Math.abs(a.reduce((sum, v, i) => sum + v * b[i], 0));
    return (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI;
  };
  const opened = (row: string, sec: number) =>
    EIGHT.filter((k) => swung(`${row}-lid${k}`, sec) > 45).length;

  it("lets one open all eight boxes and the other two", () => {
    expect(opened("up", 0)).toBe(0);
    expect(opened("up", end)).toBe(8);
    expect(opened("low", end)).toBe(2);
  });

  it("has the first fly away and the second stay", () => {
    const gone = (row: string) => {
      const a = placed(run, `${row}-body`, 0);
      const b = placed(run, `${row}-body`, end);
      return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    };
    expect(gone("up")).toBeGreaterThan(2);
    expect(gone("low")).toBeLessThan(0.9);
  });
});

describe("the two tortoises", () => {
  const run = unpackRun<PartsRun>(open("steps-run"));
  const walked = (row: string, sec: number) =>
    placed(run, `${row}-shell`, sec)[0] - placed(run, `${row}-shell`, 0)[0];

  it("start level and end far apart, the lower one not halfway", () => {
    const x = (row: string) => placed(run, `${row}-shell`, 0)[0];
    expect(x("up")).toBeCloseTo(x("low"), 2);
    const [up, low] = ["up", "low"].map((row) => walked(row, lasts(run)));
    expect(up).toBeGreaterThan(1.2);
    expect(low).toBeGreaterThan(0.2);
    expect(low).toBeLessThan(up / 2);
  });

  it("never walk backward", () => {
    for (const row of ["up", "low"])
      for (let sec = 0.1; sec < lasts(run); sec += 0.1)
        expect(walked(row, sec) - walked(row, sec - 0.1)).toBeGreaterThan(-0.004);
  });
});

describe("the three drawing hands", () => {
  const run = unpackRun<SlatesRun>(open("ai-run"));
  const { size, maps } = numbers(open("ai-lines"));
  const [half] = run.notes.half;
  /** How uneven the last circle is: how much its distance from its own middle varies. */
  const uneven = (who: string) => {
    const at: [number, number][] = [];
    for (let i = 0; i < size * size; i++) {
      const u = (((i % size) + 0.5) / size) * 2 * half - half;
      const v = ((Math.floor(i / size) + 0.5) / size) * 2 * half - half;
      if (maps[`${who}-line`][i] > 0.5 && v < 0.05) at.push([u, v]);
    }
    const mid = [0, 1].map((k) => at.reduce((sum, p) => sum + p[k], 0) / at.length);
    const far = at.map(([u, v]) => Math.hypot(u - mid[0], v - mid[1]));
    const mean = far.reduce((a, b) => a + b) / far.length;
    return Math.sqrt(far.reduce((sum, f) => sum + (f - mean) ** 2, 0) / far.length) / mean;
  };

  it("leaves the first and the third level on the last circle, and the held one behind", () => {
    const [none, answers, hints] = run.notes.order.map(uneven);
    expect(Math.abs(none - hints)).toBeLessThan(0.03);
    expect(answers).toBeGreaterThan(2 * Math.max(none, hints));
  });

  it("draws nothing before the hands begin, and all of it before they stop", () => {
    for (const who of run.notes.order) {
      const drawn = Array.from(maps[`${who}-when`]).filter((t) => t > 0);
      expect(Math.min(...drawn.slice(0, 5000))).toBeGreaterThan(0.5);
      expect(drawn.reduce((a, b) => Math.max(a, b))).toBeLessThan(lasts(run));
    }
  });
});
