import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { lasts, unpackRun } from "./machine";
import { topAt, type TopsRun } from "./tops";

const raw = inflateSync(readFileSync("public/gallery/spacing-run.bin"));
const run = unpackRun<TopsRun>(new Uint8Array(raw).buffer);
const end = lasts(run);
/** How far a top leans from straight up, in degrees. */
const lean = (side: "left" | "right", sec: number) => {
  const { x, y } = topAt(run, side, sec);
  return (Math.asin(Math.min(1, Math.hypot(x, y))) * 180) / Math.PI;
};

describe("the spacing sculpture", () => {
  it("starts with both tops lying still", () => {
    for (const side of ["left", "right"] as const) {
      expect(lean(side, 0)).toBeGreaterThan(20);
      expect(Math.abs(topAt(run, side, 0).rate)).toBeLessThan(0.5);
    }
  });

  it("ends as the study did: the crammed one has fallen, the spaced one spins", () => {
    expect(lean("left", end)).toBeGreaterThan(20);
    expect(Math.abs(topAt(run, "left", end).rate)).toBeLessThan(1);
    expect(lean("right", end)).toBeLessThan(8);
    expect(topAt(run, "right", end).rate).toBeGreaterThan(12);
  });

  it("catches the spaced one while it wobbles, before it touches its bowl", () => {
    let most = 0;
    for (let sec = 2; sec < end; sec += 0.05) most = Math.max(most, lean("right", sec));
    expect(most).toBeGreaterThan(10);
    expect(most).toBeLessThan(20);
  });

  it("gives the crammed one no more speed than a single push gives the other", () => {
    const top = (side: "left" | "right") => Math.max(...run.tracks[`${side}-rate`]);
    expect(top("left")).toBeLessThan(top("right") * 1.05);
  });

  it("spins on without a jump after the machine has stopped", () => {
    const [a, b] = [topAt(run, "right", end - 0.001), topAt(run, "right", end + 0.001)];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.01);
    expect(Math.abs(a.spin - b.spin)).toBeLessThan(0.1);
    expect(lean("right", end + 60)).toBeLessThan(4);
  });

  it("ends with both hands raised, touching neither", () => {
    for (const side of ["left", "right"] as const)
      expect(run.tracks[`${side}-arm`][run.frames - 1]).toBeGreaterThan(0.35);
  });
});
