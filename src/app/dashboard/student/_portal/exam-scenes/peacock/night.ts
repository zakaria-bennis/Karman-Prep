// A peacock's tail in the dark, by one soft lamp. One long feather sways a week before the exam; each day the tail
// opens further, and on exam day the whole fan stands open and shimmers.
import type { OpenScene } from "../stage";
import { COLORS } from "./eye";
import { fanOf } from "./fan";

export const open: OpenScene = (stage) =>
  fanOf(stage, {
    light: [-0.45, 0.55, 0.75],
    depth: 0.6,
    shadow: [0.001, 0.003, 0.004, 0.62],
    plume: `
${COLORS}
vec3 plume(vec2 p, vec3 way, float shade, float shine, float turn){
  vec4 k = colors(p, shade, turn); vec3 c = k.rgb; float in_ = k.a;
  float s2 = shine * shine, gleam = s2 * s2; c = mix(c, c * c * 1.5, 0.35);
  return c * shade * shade * (0.10 + shine * mix(1.5, 2.5, in_) + gleam * gleam * 0.9 * in_);
}
vec3 quillLight(vec3 bone, float shine){ return bone * (0.10 + 0.35 * shine); }`,
    behind: `
vec3 behind(vec2 uv){
  vec2 p = vec2(uv.x * shape, uv.y); float g = fbm(p * 0.55 + vec2(t * 0.008, 2.0));
  vec3 c = mix(vec3(0.004, 0.014, 0.022), vec3(0.010, 0.050, 0.054), smoothstep(0.25, 0.75, g));
  return c + vec3(0.020, 0.030, 0.016) * exp(-pow((uv.x - 0.42) / 0.25, 2.0));
}`,
    finish: `
  c *= 0.95 + 0.45 * near; c *= mix(1.0, mix(0.5, 1.0, smoothstep(0.12, 0.45, uv.x)), step(shape, 5.0));
  c = 1.0 - exp(-c * 2.1); c = pow(c, vec3(1.0 / 1.75));`,
  });
