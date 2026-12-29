import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { WORKS, at } from "../plan";
import { Bird } from "./bird-body";
import { END, EYE, LOOP, LOW, SIZE, moment } from "./bird-story";
import { EACH } from "./bird-wing";
import { film } from "./shapes";

/* The founder's one demand of this exhibit (2026-12-29): nothing of it is ever cut off, on a laptop or on a phone.
   So every feather of both birds is followed through the whole story, as each screen sees it. */
type Point = [number, number, number];
const birds: Record<string, Bird> = {};
const step = 0.05;
const times = Array.from({ length: Math.ceil((END + LOOP) / step) }, (_, i) => i * step);

beforeAll(async () => {
  vi.stubGlobal("fetch", (path: string) =>
    Promise.resolve(new Response(readFileSync(join(process.cwd(), "public", path))))
  );
  const { down, frame } = await film("robin-down", new AbortController().signal);
  birds.mother = new Bird([...down.a], [...frame.a], SIZE.mother, true);
  birds.chick = new Bird([...down.a], [...frame.a], SIZE.chick, true, 0.52);
});
afterAll(() => vi.unstubAllGlobals());

/** The outermost points: the root and the tip of every feather, the bill, the claws. */
function* ends(bird: Bird): Generator<Point> {
  const o = bird.feathers;
  for (let k = 0; k < o.length; k += EACH) {
    yield [o[k], o[k + 1], o[k + 2]];
    yield [0, 1, 2].map((i) => o[k + i] + o[k + 4 + i] * o[k + 3]) as Point;
  }
  yield bird.on(6, [0, 0.176, 0.385]) as Point;
  for (const [bone, side] of [
    [12, 1],
    [16, -1],
  ])
    yield bird.on(bone, [0.055 * side, -0.38, 0.147]) as Point;
}

describe("the mother bird and her chick", () => {
  const stop = WORKS.indexOf("tutoring") + 1;
  it.each([
    ["a laptop", 1440 / 900, 1.08],
    ["a phone", 390 / 844, 0],
  ])("stay whole inside the frame on %s", (_, aspect, aside) => {
    const { out, y } = at(stop, aspect, [0.08, 0.46]);
    const cut: string[] = [];
    for (const t of times) {
      const now = moment(t) as Record<string, Parameters<Bird["pose"]>[0]>;
      for (const [name, bird] of Object.entries(birds)) {
        let [left, right, top] = [9, -9, -9];
        for (const [px, py, pz] of ends(bird.pose(now[name]))) {
          const [ex, ey, ez] = pz < 0 ? EYE : [aside, y, out];
          const k = ez / (ez - pz);
          left = Math.min(left, ex + (px - ex) * k);
          right = Math.max(right, ex + (px - ex) * k);
          top = Math.max(top, ey + (py - ey) * k);
        }
        if (left < -1.03 || right > 1.03 || top > 2.97)
          cut.push(
            `${name} ${t.toFixed(2)}: ${left.toFixed(2)} to ${right.toFixed(2)}, up to ${top.toFixed(2)}`
          );
      }
    }
    expect(cut).toEqual([]);
  });

  it("never sink into the rock", () => {
    const low = times.filter((t) => {
      const now = moment(t) as Record<string, { at: number[] }>;
      return Object.values(now).some(({ at: [x, h, z] }) => z > 0.1 && x > 0 && h < LOW + 0.05);
    });
    expect(low).toEqual([]);
  });

  it("never fly into each other", () => {
    const near = times.filter((t) => {
      const { mother, chick } = moment(t) as Record<string, { at: number[] }>;
      return Math.hypot(...mother.at.map((v, i) => v - chick.at[i])) < 0.32;
    });
    expect(near).toEqual([]);
  });

  it("go round without a break at the end", () => {
    const [a, b] = [moment(END + LOOP - 1e-6), moment(END + LOOP)] as { chick: { at: number[] } }[];
    a.chick.at.forEach((v, i) => expect(v).toBeCloseTo(b.chick.at[i], 3));
  });
});
