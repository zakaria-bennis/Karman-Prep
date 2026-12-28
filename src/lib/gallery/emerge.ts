/*
 * A picture that comes to life (founder, 2026-12-28: "they should already be stills that transform into three-dimensional
 * real life"). Until someone stands before it, an exhibit is a flat still inside its frame: the whole scene, pressed onto
 * the canvas along the visitor's own lines of sight and small enough to fit. Coming to life, it gets its depth back and
 * swells out of the frame to its real size, so the still and the sculpture are one thing and nothing is ever swapped.
 */
import { Matrix4 } from "three";
import { clamp } from "./plan";

/** Where the still is seen from, in its bay's frame, and how far the canvas is off the wall. */
export const STAND = { y: 1.55, z: 4.9 } as const;
const CANVAS = 0.045;
/** A little relief is left, so that what is nearer still lies over what is farther. */
const FLAT = 0.02;
/** The canvas in every frame: its middle and its size, in its bay's frame, in meters (hall.py: one_bay). */
export const MIDDLE = [-0.006, 2.057] as const;
export const OPENING = [2.07, 1.875] as const;

/** How a scene sits in its frame: its size there, and the point of it (on the wall, in meters) in the frame's middle. */
export interface Framed {
  size: number;
  x: number;
  y: number;
}
export const FRAMED: Framed = { size: 0.76, x: 0, y: 1.72 };
/** What belongs to the painted sky stays where it is, and only gets its depth. */
export const BEHIND: Framed = { size: 1, x: MIDDLE[0], y: MIDDLE[1] };

/** The still ends at its frame, and what comes to life reaches out over it: the window it is seen through, as many times
 *  the frame's opening. */
export const window_ = (out: number) => 1 + 3 * swell((out - 0.1) / 0.45);

/** Starts gently and lands softly. */
export const swell = (t: number) => {
  const u = clamp(t);
  return u * u * u * (u * (6 * u - 15) + 10);
};

/** The scene's place in its bay at `out`: 0 the still in the frame, 1 the sculpture as it really stands. */
export function emerge(out: number, { size, x, y }: Framed, into = new Matrix4()): Matrix4 {
  const e = clamp(out);
  if (e === 1) return into.identity();
  const s = FLAT + (1 - FLAT) * e;
  const m = size + (1 - size) * e;
  /* along each line of sight toward the canvas: farther things move more, so no line of sight changes */
  const k = (s - 1) / (STAND.z - CANVAS);
  const press = new Matrix4().set(
    ...([1, 0, 0, 0] as const),
    ...([0, 1, k * STAND.y, -k * CANVAS * STAND.y] as const),
    ...([0, 0, 1 + k * STAND.z, -k * CANVAS * STAND.z] as const),
    ...([0, 0, k, 1 - k * CANVAS] as const)
  );
  const [dx, dy] = [(MIDDLE[0] - x) * (1 - e), (MIDDLE[1] - y) * (1 - e)];
  return into
    .makeScale(m, m, m)
    .setPosition(x * (1 - m) + dx, y * (1 - m) + dy, CANVAS * (1 - m))
    .multiply(press);
}
