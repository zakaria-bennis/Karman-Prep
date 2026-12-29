// By day the silks are pale and the sun stands behind them, so they glow in the bright air.
import type { OpenScene } from "../stage";
import { silk } from "./cloth";

export const open: OpenScene = (stage) =>
  silk(stage, {
    dyes: [
      [1.0, 0.7, 0.74],
      [0.6, 0.86, 1.0],
      [1.0, 0.95, 0.58],
      [0.64, 1.0, 0.84],
      [0.84, 0.74, 1.0],
    ],
    light: [-0.45, 0.8, 0.4],
    sun: [1.0, 0.95, 0.85],
    air: [0.72, 0.8, 0.94],
    dense: 0.6,
    pastel: 1,
    calm: 1,
    deep: 0.6,
    gleam: 0.95,
    through: 0.95,
    behind: `
vec3 behind(vec2 uv){
  vec2 p = vec2(uv.x * shape, uv.y); float g = fbm(p * 0.6 + vec2(t * 0.012, 0.0));
  vec3 c = mix(vec3(0.42, 0.66, 0.96), vec3(1.0, 1.02, 1.04), smoothstep(0.30, 0.72, g));
  // the sun, over the card's top edge
  vec2 q = (p - vec2(0.50 * shape, 1.25)) / vec2(2.2, 1.0); return c + vec3(0.9, 0.78, 0.52) * exp(-dot(q, q));
}`,
    finish: `
  c = 1.0 - exp(-c * 1.7); c = pow(c, vec3(1.0 / 1.7));`,
  });
