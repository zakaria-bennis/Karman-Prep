// Silk in the night air, with the moon behind it. One ribbon flies a week before the exam; each day another color
// joins, and on exam day they weave together across the whole card.
import type { OpenScene } from "../stage";
import { silk } from "./cloth";

export const open: OpenScene = (stage) =>
  silk(stage, {
    dyes: [
      [0.1, 0.36, 0.98],
      [0.02, 0.72, 0.55],
      [0.62, 0.16, 0.92],
      [0.98, 0.62, 0.16],
      [0.95, 0.1, 0.34],
    ],
    light: [-0.5, 0.75, 0.42],
    sun: [1.0, 1.05, 1.18],
    air: [0.1, 0.13, 0.22],
    dense: 0.74,
    pastel: 0,
    calm: 0.36,
    deep: 0.2,
    gleam: 1.15,
    through: 0.42,
    behind: `
vec3 behind(vec2 uv){
  vec2 p = vec2(uv.x * shape, uv.y); float g = fbm(p * 0.6 + vec2(t * 0.012, 0.0));
  vec3 c = mix(vec3(0.003, 0.006, 0.020), vec3(0.008, 0.018, 0.050), g);
  vec2 q = (p - vec2(0.44 * shape, 1.2)) / vec2(1.9, 0.9); return c + vec3(0.035, 0.055, 0.10) * exp(-dot(q, q));
}`,
    finish: `
  c = 1.0 - exp(-c * 1.7); c = pow(c, vec3(1.0 / 1.8));`,
  });
