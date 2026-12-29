// A bright garden in the morning, pale with sun, the bird in front of it lit through its wings.
import type { OpenScene } from "../stage";
import { hover } from "./scene";

export const open: OpenScene = (stage) =>
  hover(stage, {
    hour: "day",
    light: [0.35, 0.45, 0.8],
    sun: [1.6, 1.45, 1.2],
    behind: `
vec3 behind(vec2 uv){
  vec2 at = vec2(uv.x + 0.006 * sin(t * 0.21), 0.5 + (uv.y - 0.5) * 3.765 / shape + 0.008 * sin(t * 0.17));
  vec3 c = pow(texture(garden, at).rgb, vec3(1.9));
  return c * 1.5 + mix(vec3(0.30, 0.42, 0.22), vec3(0.52, 0.68, 0.60), uv.y) * 0.75;
}`,
    lift: "b.rgb *= 1.05;",
    finish: `
  c = 1.0 - exp(-c * 1.6); c = pow(c, vec3(1.0 / 1.8));`,
  });
