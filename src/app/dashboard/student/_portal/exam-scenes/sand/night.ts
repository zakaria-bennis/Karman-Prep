// Pale golden sand on a dark blued steel plate, under one warm lamp from the side. The plate hums, and the sand jumps
// into a figure: a plain one a week before the exam, a richer one each day, and on exam day a perfect rose.
import type { OpenScene } from "../stage";
import { sandOn } from "./plate";

export const open: OpenScene = (stage) =>
  sandOn(stage, {
    light: [-0.8, 0.36, 0.48],
    sun: [2.3, 1.62, 0.92],
    sky: [0.035, 0.05, 0.095],
    grain: [
      [0.52, 0.31, 0.13],
      [0.8, 0.56, 0.28],
      [0.92, 0.76, 0.5],
      [0.98, 0.93, 0.84],
    ],
    shadow: 0.8,
    calm: 0.2,
    metal: `
vec3 metal(vec2 p, float line, float px){
  vec3 c = mix(vec3(0.008, 0.014, 0.030), vec3(0.018, 0.034, 0.068), smoothstep(-3.0, 4.0, p.y));
  // the lamp, drawn out by the brush marks into a tall band that breaks up line by line
  float at_ = (p.x + 2.9 + 0.22 * p.y + line * 1.5) / (1.25 + 0.08 * p.y); float band = exp(-at_ * at_);
  float wide = exp(-pow((p.x + 0.6) / 4.2, 2.0));
  c += vec3(0.30, 0.20, 0.115) * band * (0.55 + 1.3 * line) * 0.42 + vec3(0.012, 0.034, 0.074) * wide * (1.0 + 1.6 * line);
  return c * (1.0 + 0.9 * line);
}`,
    finish: `
  c = 1.0 - exp(-c * 1.5); c = pow(c, vec3(1.0 / 1.9));`,
  });
