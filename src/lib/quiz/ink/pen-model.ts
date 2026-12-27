// How the pen feels. The ink is a small weight pulled along by a spring, so the shake of a hand or a mouse
// never reaches the page, while quick strokes and sharp turns stay the student's own. Nothing here knows
// what is being written: any word, sign or drawing comes out as itself, only steadier.
//
// The method is Google's Ink Stroke Modeler (github.com/google/ink-stroke-modeler, Apache License 2.0):
// an average over the last moments that lets go as the hand speeds up, then the spring. Written again
// here for the browser, with its settings tuned for each kind of pointer.
import type { InkPoint } from "./types";

type At = { x: number; y: number };
export type PenSettings = {
  /** Averaging: over how long (s), in full below `slow` and not at all above `fast` (px a second). */
  window: number;
  slow: number;
  fast: number;
  /** The spring: how quickly the ink follows (a second), and how much it is held back from ringing. */
  pull: number;
  hold: number;
  /** Once the pen lifts, what wobble is left is evened out over this many pixels. */
  calm: number;
};

export const PEN_SETTINGS: Record<"mouse" | "touch" | "pen", PenSettings> = {
  mouse: { window: 0.06, slow: 220, fast: 1300, pull: 54, hold: 0.85, calm: 7 },
  touch: { window: 0.045, slow: 120, fast: 900, pull: 54, hold: 0.8, calm: 4 },
  pen: { window: 0.03, slow: 60, fast: 400, pull: 70, hold: 0.8, calm: 0 },
};

const STEP = 1 / 180;
/** The ink's width follows its speed, as a real pen's does: 1 is slow and full, 0 a flick. */
const FULL = 90;
const FLICK = 1900;

/** An even average along the line. It narrows to nothing at the ends and at a sharp turn, so a corner stays
 *  a corner and a small loop stays open. */
function calmed(ink: InkPoint[], reach: number): InkPoint[] {
  if (ink.length < 5) return ink;
  const along = [0];
  for (let i = 1; i < ink.length; i++)
    along.push(along[i - 1] + Math.hypot(ink[i].x - ink[i - 1].x, ink[i].y - ink[i - 1].y));
  const total = along[along.length - 1];
  const near = (i: number, by: number) => {
    let j = i;
    while (j + Math.sign(by) >= 0 && j + Math.sign(by) < ink.length) {
      if (Math.abs(along[j] - along[i]) >= Math.abs(by)) break;
      j += Math.sign(by);
    }
    return j;
  };
  const turn = ink.map((p, i) => {
    const [a, b] = [ink[near(i, -6)], ink[near(i, 6)]];
    const d = Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x);
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  });
  return ink.map((p, i) => {
    let r = Math.min(reach, along[i], total - along[i]);
    for (let j = near(i, -reach); j <= near(i, reach); j++)
      if (turn[j] > 0.9) r = Math.min(r, Math.abs(along[i] - along[j]));
    if (r < 0.8) return p;
    let [x, y, w] = [0, 0, 0];
    for (let j = near(i, -r); j <= near(i, r); j++) {
      const d = (along[j] - along[i]) / r;
      // each point counts for the length of line it stands for
      const span = (along[Math.min(j + 1, ink.length - 1)] - along[Math.max(j - 1, 0)]) / 2;
      const g = Math.exp(-2 * d * d) * span;
      x += ink[j].x * g;
      y += ink[j].y * g;
      w += g;
    }
    return w > 0 ? { ...p, x: x / w, y: y / w } : p;
  });
}

export class PenModel {
  /** The ink so far. `p` is how firmly the pen seems to press. */
  readonly points: InkPoint[] = [];
  private recent: { x: number; y: number; t: number; d: number; dt: number }[] = [];
  private pos: At;
  private vel: At = { x: 0, y: 0 };
  private aim: At;
  private t: number;
  private press = 0.62;

  constructor(
    private readonly set: PenSettings,
    x: number,
    y: number,
    /** Milliseconds. */
    ms: number,
    private real?: number
  ) {
    this.pos = { x, y };
    this.aim = { x, y };
    this.t = ms / 1000;
    this.recent.push({ x, y, t: this.t, d: 0, dt: 0 });
    this.points.push({ x, y, p: real ?? this.press });
  }

  private steady(x: number, y: number, t: number): At {
    const last = this.recent.at(-1)!;
    this.recent.push({ x, y, t, d: Math.hypot(x - last.x, y - last.y), dt: t - last.t });
    while (this.recent[0].t < t - this.set.window) this.recent.shift();
    const time = this.recent.reduce((n, r) => n + r.dt, 0);
    if (time <= 0) return { x, y };
    const ax = this.recent.reduce((n, r) => n + r.x * r.dt, 0) / time;
    const ay = this.recent.reduce((n, r) => n + r.y * r.dt, 0) / time;
    const speed = this.recent.reduce((n, r) => n + r.d, 0) / time;
    const k = Math.max(0, Math.min(1, (speed - this.set.slow) / (this.set.fast - this.set.slow)));
    return { x: ax + (x - ax) * k, y: ay + (y - ay) * k };
  }

  private spring(s: { pos: At; vel: At }, aim: At, dt: number) {
    const { pull, hold } = this.set;
    const axis = (k: "x" | "y") => (aim[k] - s.pos[k]) * pull * pull - 2 * hold * pull * s.vel[k];
    s.vel = { x: s.vel.x + axis("x") * dt, y: s.vel.y + axis("y") * dt };
    s.pos = { x: s.pos.x + s.vel.x * dt, y: s.pos.y + s.vel.y * dt };
  }

  move(x: number, y: number, ms: number, real?: number): void {
    // browsers may stamp several samples with one time
    const t = Math.max(ms / 1000, this.t + 0.0005);
    if (real !== undefined) this.real = real;
    const to = this.steady(x, y, t);
    const from = this.aim;
    const span = Math.min(t - this.t, 0.25);
    const steps = Math.max(1, Math.ceil(span / STEP));
    const state = { pos: this.pos, vel: this.vel };
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      const aim = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
      this.spring(state, aim, span / steps);
      this.lay(state, span / steps);
    }
    this.pos = state.pos;
    this.vel = state.vel;
    this.aim = to;
    this.t = t;
  }

  private lay(s: { pos: At; vel: At }, dt: number) {
    const speed = Math.hypot(s.vel.x, s.vel.y);
    const want = this.real ?? 0.8 - 0.5 * Math.max(0, Math.min(1, (speed - FULL) / (FLICK - FULL)));
    this.press += (want - this.press) * Math.min(1, dt / 0.05);
    const last = this.points.at(-1)!;
    if (Math.hypot(s.pos.x - last.x, s.pos.y - last.y) < 0.35) return;
    this.points.push({ x: s.pos.x, y: s.pos.y, p: this.press });
  }

  /** The ink from where it is to the pointer: drawn while writing, so it never seems to lag, and laid
   *  for good when the pen lifts. */
  tail(x: number, y: number): InkPoint[] {
    const s = { pos: this.pos, vel: this.vel };
    const out: InkPoint[] = [];
    let near = Math.hypot(x - s.pos.x, y - s.pos.y);
    for (let i = 0; i < 40 && near > 0.4; i++) {
      this.spring(s, { x, y }, STEP);
      const now = Math.hypot(x - s.pos.x, y - s.pos.y);
      if (now > near) break; // past its closest: a pen that has stopped does not ring
      near = now;
      out.push({ x: s.pos.x, y: s.pos.y, p: this.press });
    }
    out.push({ x, y, p: this.press });
    return out;
  }

  /** The finished stroke. */
  lift(x: number, y: number): InkPoint[] {
    const ink = [...this.points, ...this.tail(x, y)];
    return this.set.calm ? calmed(ink, this.set.calm) : ink;
  }
}
