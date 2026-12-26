// Karman's sixteen feelings (founder, 2026-12-25), acted with his face and ears alone. Each is a short list of poses
// he passes through, with small motions laid over them, and each ends back at his everyday face (Karman.tsx plays it).
import type { Act, Ease } from "./act";
import { ANSWERING } from "./actsAnswering";
import { WORKING } from "./actsWorking";
import { REST, clamp, ramp, type Pose } from "./pose";

export type Feeling = keyof typeof WORKING | keyof typeof ANSWERING;
export const ACTS: Record<Feeling, Act> = { ...WORKING, ...ANSWERING };

const EASE: Record<Ease, (u: number) => number> = {
  back: (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2,
  out: (u) => 1 - (1 - u) ** 3,
  io: (u) => u * u * (3 - 2 * u),
};
/** Shut eyes are drawn another way, so they change at once. */
const AT_ONCE = new Set<keyof Pose>(["shut", "shutL", "shutR"]);
const PARTS = Object.keys(REST) as (keyof Pose)[];
/** How long he takes to come back to his everyday face. */
const REST_IN = 0.7;

/** How long a feeling lasts, with the way back to rest. */
export const lasts = (feeling: Feeling) => ACTS[feeling].seconds + REST_IN;

/** His pose `t` seconds into a feeling. */
export function poseAt(feeling: Feeling, t: number): Pose {
  const act = ACTS[feeling];
  const p = { ...REST };
  const now = Math.min(t, act.seconds);
  for (const [at, takes, pose, ease = "back"] of act.keys) {
    if (now < at) break;
    const u = clamp((now - at) / takes);
    const to = { ...REST, ...pose };
    for (const part of PARTS)
      if (AT_ONCE.has(part)) p[part] = u > 0.35 ? to[part] : p[part];
      else p[part] += (to[part] - p[part]) * EASE[ease](u);
  }
  act.moves(now, p);
  for (const blink of act.blinks) {
    const u = Math.abs(now - blink) / 0.09;
    if (u >= 1) continue;
    p.openL *= 0.1 + 0.9 * u;
    p.openR *= 0.1 + 0.9 * u;
  }
  act.ears?.(t, p);
  if (t > act.seconds) {
    const back = ramp(act.seconds, act.seconds + REST_IN, t);
    for (const part of PARTS) p[part] += (REST[part] - p[part]) * back;
    if (back > 0.4) p.shut = p.shutL = p.shutR = 0;
  }
  return p;
}
