// The other butterflies that come by as exam day nears: some far behind and some nearly as near as ours. Each has a
// part of the card of its own and wanders in it.
import type { Mood } from "./shape";
import type { Pose } from "./insect";

export type Depth = "far" | "near";
interface Flier {
  depth: Depth;
  /** The middle of its part of the card (0 to 1), wide card and narrow. */
  wide: readonly [number, number];
  narrow: readonly [number, number];
  size: number;
  /** How near exam day must be before it comes. */
  from: number;
  pace: number;
  seed: number;
}

const flier = (
  depth: Depth,
  wide: readonly [number, number],
  narrow: readonly [number, number],
  size: number,
  from: number,
  seed: number
): Flier => ({ depth, wide, narrow, size, from, seed, pace: 0.8 + 0.4 * ((seed * 0.618) % 1) });

const FLOCK: readonly Flier[] = [
  flier("far", [0.4, 0.62], [0.38, 0.86], 0.19, 0.76, 1.3),
  flier("far", [0.695, 0.3], [0.66, 0.1], 0.2, 0.8, 4.1),
  flier("far", [0.8, 0.52], [0.86, 0.9], 0.17, 0.86, 7.7),
  flier("far", [0.47, 0.26], [0.74, 0.88], 0.22, 0.88, 10.2),
  flier("far", [0.88, 0.2], [0.92, 0.12], 0.21, 0.9, 13.9),
  flier("far", [0.35, 0.3], [0.32, 0.12], 0.16, 0.92, 17.5),
  flier("near", [0.485, 0.5], [0.61, 0.88], 0.27, 0.86, 21.1),
  flier("near", [0.735, 0.2], [0.8, 0.12], 0.3, 0.9, 25.4),
  flier("near", [0.83, 0.3], [0.94, 0.86], 0.24, 0.93, 29.8),
  flier("near", [0.42, 0.26], [0.86, 0.98], 0.22, 0.95, 33.3),
];

const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Those of one depth at this moment. */
export function flock(depth: Depth, t: number, near: number, shape: number) {
  const phone = shape < 5;
  const out: { mood: Mood; pose: Pose }[] = [];
  for (const f of FLOCK) {
    const here = ease(f.from, f.from + 0.06, near);
    if (f.depth !== depth || here <= 0) continue;
    const go = t * 0.17 * f.pace + f.seed;
    // a few strokes, then a glide on wings held half up
    const work = 0.5 + 0.5 * Math.sin(t * 0.55 * f.pace + f.seed * 3);
    const beat = (at: number) =>
      0.62 + (0.16 + 0.62 * work) * Math.sin(at * 4.2 * f.pace + f.seed * 5);
    const [x, y] = phone ? f.narrow : f.wide;
    const wander = phone ? 0.16 : 0.3;
    const flat = 0.5 + 0.5 * Math.sin(f.seed * 2.3);
    out.push({
      mood: { filled: 1, fold: beat(t), foldBefore: beat(t - 0.14), t: t + f.seed },
      pose: {
        at: [
          x * shape + wander * (Math.sin(go) + 0.4 * Math.sin(go * 2.3 + f.seed)),
          y +
            (phone ? 0.05 : 0.1) * Math.sin(go * 1.4 + f.seed) -
            0.018 * Math.cos(t * 4.2 * f.pace + f.seed * 5) * work,
        ],
        size: f.size * here,
        turn: 0.7 * Math.sin(f.seed * 4) + 0.35 * Math.sin(go * 1.2),
        tilt: -0.25 - 0.75 * flat,
        roll: 1.1 * Math.sin(f.seed * 1.7) + 0.35 * Math.sin(go * 0.9 + 1),
      },
    });
  }
  return out;
}
