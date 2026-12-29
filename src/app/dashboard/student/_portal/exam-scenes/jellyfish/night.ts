// Jellyfish at night, in deep blue water, shining from within.
import { sea } from "./sea";

export const open = sea(
  [
    {
      skin: [0.2, 0.5, 1.0],
      core: [1.0, 0.42, 0.42],
      edge: [0.62, 0.9, 1.0],
      frill: [0.95, 0.62, 0.78],
      veil: 0.35,
      glow: 1.3,
    },
    {
      skin: [0.26, 0.72, 0.95],
      core: [0.62, 0.95, 1.0],
      edge: [0.6, 1.0, 0.98],
      frill: [0.5, 0.85, 1.0],
      veil: 0.35,
      glow: 1.1,
    },
    {
      skin: [0.4, 0.38, 1.0],
      core: [1.0, 0.55, 0.2],
      edge: [0.85, 0.82, 1.0],
      frill: [0.9, 0.55, 0.85],
      veil: 0.35,
      glow: 1.2,
    },
  ],
  { close: [1.35, 1.35, 1.35], far: [0.42, 0.72, 1.0], small: 1.1 },
  `vec3 sea(vec2 p, vec4 close, vec4 far, vec4 glow){
    float x = p.x / shape;
    vec3 c = mix(vec3(0.002, 0.009, 0.034), vec3(0.006, 0.070, 0.165), smoothstep(-0.25, 1.35, p.y) * (0.45 + 0.55 * smoothstep(0.1, 0.6, x)));
    c += vec3(0.015, 0.10, 0.17) * shafts(p, 1.0) * (0.25 + 0.75 * p.y) * smoothstep(0.15, 0.5, x);
    c = c * (1.0 - far.a) + far.rgb;
    c += motes(p) * vec3(0.30, 0.55, 0.70) * 0.5;
    c = c * (1.0 - close.a) + close.rgb + glow.rgb * 0.6;
    return c;
  }
  vec3 eye(vec3 c){ return pow(1.0 - exp(-c * 1.6), vec3(1.0 / 1.9)); }`
);
