// The badger's own small movements, which its feelings are made of (badgerActs.ts, badgerAtWork.ts).
import type { BadgerPose as Pose } from "./badger";
import { span, wave } from "./play";

export const ears = (v: number, t = 0) => ({ earL: v, earR: v, turnL: t, turnR: t });
export const lids = (v: number) => ({ lidL: v, lidR: v });
/** Its nose works: little quick pulls up and to both sides. */
export const sniff = (p: Pose, t: number, a: number, b: number, hz = 3.2, k = 1) => {
  const v = k * span(t, a, b, 0.2);
  p.nose += v * 0.32 * (0.5 - 0.5 * Math.cos((t - a) * Math.PI * 2 * hz));
  p.wag += v * 0.2 * wave(t - a, hz / 2);
};
/** Digging: the head goes down and forward, and throws the earth up, `hz` times a second. */
export const dig = (p: Pose, t: number, a: number, b: number, hz = 2.6, k = 1) => {
  const v = k * span(t, a, b, 0.18),
    s = wave(t - a, hz);
  p.y += v * (6 + 4 * s);
  p.pitch += v * (-7 + 9 * s);
  p.nose += v * 0.5 * s;
  p.roll += v * 3 * wave(t - a, hz / 2);
};
/** It shakes itself: the head one way, the fur the other. */
export const shake = (p: Pose, t: number, a: number, b: number, hz = 5.4, k = 1) => {
  const v = k * span(t, a, b, 0.18);
  p.roll += 10 * v * wave(t - a, hz);
  p.fluff += 0.6 * v;
  p.earL += 22 * v * wave(t - a - 0.05, hz);
  p.earR -= 22 * v * wave(t - a - 0.05, hz);
};
