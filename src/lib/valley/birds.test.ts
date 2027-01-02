// The birds over the landscape (birds.ts): a real wingbeat, and never the old V.
import { describe, expect, it } from "vitest";
import { DOWN, beat, birdFaces, crowd, effort, pose } from "./birds";

const dice = (luck: number) => () => (luck = (luck * 16807) % 2147483647) / 2147483647;
const steps = Array.from({ length: 200 }, (_, i) => i / 200);

describe("a wingbeat", () => {
  it("goes down faster than it comes up", () => {
    const arms = steps.map((t) => beat(t).arm);
    const low = arms.indexOf(Math.min(...arms)) / 200;
    expect(low).toBeCloseTo(DOWN, 1);
    expect(DOWN).toBeLessThan(0.45);
  });

  it("bends at the wrist on the way up, and is at full stretch on the way down", () => {
    for (const t of steps) {
      const p = beat(t);
      if (t > DOWN + 0.1 && t < 0.9) expect(p.hand).toBeLessThan(-0.3);
      if (t < DOWN) expect(p.fold).toBe(0);
    }
  });

  it("never jumps, from beat to beat or into a glide", () => {
    const bird = { rate: 2.8, seed: 0.37 };
    let was = pose(bird, 0);
    for (let t = 1 / 240; t < 20; t += 1 / 240) {
      const now = pose(bird, t);
      for (const k of ["arm", "hand", "fold", "lift"] as const)
        expect(Math.abs(now[k] - was[k])).toBeLessThan(0.14);
      was = now;
    }
  });

  it("rests between beats, each bird in its own time", () => {
    const busy = (seed: number) =>
      Array.from({ length: 600 }, (_, i) => effort({ rate: 3, seed }, i / 20));
    for (const seed of [0.1, 0.5, 0.9]) {
      const share = busy(seed).filter((e) => e < 0.05).length / 600;
      expect(share).toBeGreaterThan(0.1);
      expect(share).toBeLessThan(0.7);
    }
    expect(busy(0.1)).not.toEqual(busy(0.5));
  });

  it("settles into a glide when everything comes to rest", () => {
    const bird = { rate: 2.8, seed: 0.37 };
    expect(pose(bird, 3, 1)).toEqual(pose(bird, 9.1, 1));
  });
});

describe("a flock", () => {
  it("is a loose crowd with room between the birds", () => {
    for (let luck = 1; luck < 30; luck++) {
      const places = crowd(9, dice(luck * 7919));
      expect(places).toHaveLength(9);
      places.forEach((a, i) =>
        places
          .slice(i + 1)
          .forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.25))
      );
    }
  });

  it("is never two arms trailing back from a leader", () => {
    for (let luck = 1; luck < 30; luck++) {
      const places = crowd(11, dice(luck * 7919)).sort((a, b) => a[0] - b[0]);
      /* in a V the birds further back stand further out, every time */
      const out = places.map((p) => Math.abs(p[1] - places[0][1]));
      const grows = out.slice(1).filter((v, i) => v > out[i]).length;
      expect(grows).toBeLessThan(10);
    }
  });
});

it("is the same bird on a graphics card: whole triangles, wings on both sides", () => {
  const { at, wing } = birdFaces();
  expect(at.length % 3).toBe(0);
  expect(wing).toHaveLength(at.length);
  const reach = at.filter((_, i) => wing[i]).map((p) => p[2]);
  expect(Math.min(...reach)).toBe(-1);
  expect(Math.max(...reach)).toBe(1);
});
