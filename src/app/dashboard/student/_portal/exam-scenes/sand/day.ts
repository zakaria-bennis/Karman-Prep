// By day the plate is bright satin silver under a window: blue sky in it, and a band of sun, and the sand on it warm and pale.
import type { OpenScene } from "../stage";
import { sandOn } from "./plate";

export const open: OpenScene = (stage) =>
  sandOn(stage, {
    light: [-0.62, 0.5, 0.6],
    sun: [1.75, 1.42, 0.98],
    sky: [0.26, 0.31, 0.4],
    grain: [
      [0.46, 0.22, 0.075],
      [0.74, 0.42, 0.15],
      [0.9, 0.62, 0.3],
      [0.98, 0.88, 0.7],
    ],
    shadow: 0.5,
    calm: 1,
    metal: `
vec3 metal(vec2 p, float line, float px){
  vec3 c = mix(vec3(0.60, 0.71, 0.86), vec3(0.80, 0.91, 1.06), smoothstep(-2.5, 3.0, p.y));
  float at_ = (p.x - 0.9 + 0.35 * p.y + line * 1.2) / (2.2 + 0.10 * p.y); float band = exp(-at_ * at_);
  c += vec3(0.95, 0.86, 0.70) * band * (0.75 + 1.4 * line);
  return c * (1.0 + 0.62 * line);
}`,
    finish: `
  c = 1.0 - exp(-c * 1.65); c = pow(c, vec3(1.0 / 1.7));`,
  });
