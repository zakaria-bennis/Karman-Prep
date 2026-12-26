// What an act is made of. The acts themselves are in actsWorking.ts and actsAnswering.ts; acts.ts plays them.
import { ramp, type Pose } from "./pose";

export type Ease = "back" | "out" | "io";
/** When it starts, how long it takes, the pose, and how it arrives ("back" goes a little past and settles). */
export type Key = [number, number, Partial<Pose>, Ease?];
export type Act = {
  seconds: number;
  /** The moment that shows the feeling best: what a student who asked for less motion sees, held still. */
  held: number;
  keys: Key[];
  /** Changes the pose a little at every moment. */
  moves: (t: number, p: Pose) => void;
  ears?: (t: number, p: Pose) => void;
  blinks: number[];
};

export const above = (v: number) => Math.max(0, v);
export const breathe = (p: Pose, t: number, from: number, deep = 1) => {
  const k = deep * ramp(from, from + 0.6, t) * Math.sin((t - from) * 1.9);
  p.sy += 0.012 * k;
  p.y -= 0.6 * k;
};
