// The blue hour: a dim garden, and a warm lamp on the bird with the last cool sky behind it.
import type { OpenScene } from "../stage";
import { hover } from "./scene";

export const open: OpenScene = (stage) =>
  hover(stage, {
    hour: "night",
    light: [0.45, 0.3, 0.85],
    sun: [1.5, 1.15, 0.85],
    behind: `
vec3 behind(vec2 uv){
  vec2 at = vec2(uv.x + 0.006 * sin(t * 0.21), 0.5 + (uv.y - 0.5) * 3.765 / shape + 0.008 * sin(t * 0.17));
  vec3 c = pow(texture(garden, at).rgb, vec3(2.1));
  // the last blue of the day lies over it
  return c * vec3(1.05, 0.92, 0.95) + mix(vec3(0.003, 0.010, 0.024), vec3(0.007, 0.026, 0.070), uv.y);
}`,
    lift: "b.rgb *= 1.55;",
    finish: `
  c = 1.0 - exp(-c * 1.9); c = pow(c, vec3(1.0 / 1.9));`,
  });
