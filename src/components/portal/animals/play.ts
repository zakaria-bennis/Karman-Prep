// Plays an animal's feelings: the pose at a moment, and what lags behind the head and swings on.
import type { Act, Animal, Ease, Feeling, Held, Lag } from "./kinds";
import { clamp } from "./solid";

const EASE: Record<Ease, (u: number) => number> = {
  back: (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2,
  out: (u) => 1 - (1 - u) ** 3,
  io: (u) => u * u * (3 - 2 * u),
};
export const ramp = (a: number, b: number, t: number) => EASE.io(clamp((t - a) / (b - a)));
/** Up at `a`, down at `b`, each over `r` seconds. */
export const span = (t: number, a: number, b: number, r = 0.2) =>
  ramp(a, a + r, t) * (1 - ramp(b - r, b, t));
export const hop = (t: number, a: number, d: number, h: number) => {
  const u = (t - a) / d;
  return u <= 0 || u >= 1 ? 0 : -h * 4 * u * (1 - u);
};
export const wave = (t: number, hz: number) => Math.sin(t * Math.PI * 2 * hz);

/** How long it takes to come back to its everyday face. */
const REST_IN = 0.7;
export const lasts = (animal: Animal, feeling: Feeling) => animal.acts[feeling].seconds + REST_IN;

/** Its pose `t` seconds into a feeling. */
export function poseAt<P extends Held>(animal: Animal<P>, feeling: Feeling, t: number): P {
  const act: Act<P> = animal.acts[feeling];
  const { rest } = animal;
  const parts = Object.keys(rest) as (keyof Held)[];
  const p: P = { ...rest };
  const now = Math.min(t, act.seconds);
  for (const [at, takes, pose, ease = "back"] of act.keys) {
    if (now < at) break;
    const u = clamp((now - at) / takes);
    const to: P = { ...rest, ...pose };
    for (const k of parts)
      // smiling eyes are drawn another way, so they change at once
      p[k] = k === "smile" ? (u > 0.35 ? to[k] : p[k]) : p[k] + (to[k] - p[k]) * EASE[ease](u);
  }
  act.moves?.(now, p);
  const shut = Math.max(
    0,
    ...(act.blinks ?? []).map((b) => 1 - Math.abs(now - b) / 0.1),
    ...(act.slow ?? []).map((b) => span(now, b, b + 1.05, 0.38))
  );
  p.lidL = Math.max(p.lidL, shut);
  p.lidR = Math.max(p.lidR, shut);
  if (t > act.seconds) {
    const back = ramp(act.seconds, act.seconds + REST_IN, t);
    for (const k of parts) p[k] += (rest[k] - p[k]) * back;
    if (back > 0.4) p.smile = 0;
  }
  return p;
}

/** Swings what is loose: give it each pose in turn, and the seconds since the last. */
export function swinging(animal: Animal) {
  const all = [
    { push: (b: Held) => -b.roll * 0.075 - b.yaw * 0.06 - b.x * 0.1, stiff: 150, calm: 9 },
    { push: (b: Held) => -b.yaw * 0.07 + b.roll * 0.05 - b.x * 0.14, stiff: 95, calm: 7.5 },
    ...animal.loose,
  ].map((l) => ({ ...l, at: 0, speed: 0 }));
  let before: Held | null = null;
  return (p: Held, dt: number): Lag => {
    if (before && dt > 0) {
      const by = { ...p };
      for (const k of Object.keys(by) as (keyof Held)[]) by[k] = (p[k] - before[k]) / dt;
      const steps = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / steps;
      for (const l of all) {
        const to = clamp(l.push(by), -26, 26);
        for (let k = 0; k < steps; k++) {
          l.speed += ((to - l.at) * l.stiff - l.speed * l.calm) * h;
          l.at += l.speed * h;
        }
      }
    }
    before = p;
    const [hat, tails, ...own] = all.map((l) => l.at);
    return { hat, tails, own };
  };
}
