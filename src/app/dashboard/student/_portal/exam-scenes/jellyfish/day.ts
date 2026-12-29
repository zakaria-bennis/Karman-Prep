// Jellyfish by day in shallow, sunlit water: milky, clear and light.
import { sea } from "./sea";

export const open = sea(
  [
    {
      skin: [0.92, 0.97, 1.0],
      core: [0.86, 0.26, 0.5],
      edge: [1.0, 1.0, 1.0],
      frill: [1.0, 0.86, 0.9],
      veil: 1.25,
      glow: 1.1,
    },
    {
      skin: [0.9, 0.97, 1.0],
      core: [0.5, 0.3, 0.86],
      edge: [1.0, 1.0, 1.0],
      frill: [0.9, 0.88, 1.0],
      veil: 1.25,
      glow: 1.1,
    },
    {
      skin: [0.95, 0.95, 1.0],
      core: [0.98, 0.42, 0.26],
      edge: [1.0, 1.0, 1.0],
      frill: [1.0, 0.9, 0.8],
      veil: 1.25,
      glow: 1.1,
    },
  ],
  { close: [2.3, 2.3, 2.3], far: [1.25, 1.45, 1.55], small: 1.4 },
  `vec3 sea(vec2 p, vec4 close, vec4 far, vec4 glow){
    float x = p.x / shape, dance = dapple(p);
    vec3 c = mix(vec3(0.07, 0.40, 0.54), vec3(0.34, 0.74, 0.82), smoothstep(-0.3, 1.2, p.y));
    c += vec3(0.46, 0.50, 0.42) * shafts(p, 1.0) * (0.35 + 0.65 * p.y);
    c += vec3(0.34, 0.38, 0.30) * dance * smoothstep(0.25, 1.1, p.y) * 0.9;
    c = mix(c, vec3(0.72, 0.90, 0.93), 0.42 * smoothstep(0.46, 0.14, x));
    c = c * (1.0 - far.a) + far.rgb;
    c += motes(p) * 0.25;
    c = c * (1.0 - close.a) + close.rgb * (0.88 + 0.55 * dance * smoothstep(0.1, 0.9, p.y)) + glow.rgb * 0.12;
    return c;
  }
  vec3 eye(vec3 c){ return pow(1.0 - exp(-c * 1.5), vec3(1.0 / 1.9)); }`
);
