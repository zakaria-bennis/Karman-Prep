// The koi pond at noon: shallow, clear and pale, with the sun's net running over light stones.
import { pond } from "./pond";

export const open = pond(
  {
    toSun: [-0.5, 0.42, 0.757],
    sunlight: [1.95, 1.8, 1.52],
    skylight: [0.32, 0.47, 0.57],
    shade: [0.12, 0.2, 0.26],
    tint: [0.5, 0.8, 0.82],
    murk: 0.17,
    fish: 1.06,
    calm: 0.3,
    leaf: [1.75, 1.3, 1.5],
    petal: [1.95, 1.7, 1.7],
    lamp: 0,
  },
  `vec3 overWater(vec3 c, vec3 s, vec2 p){
    // the sky lies on the water in soft pale patches, and bright on the waves that lean toward the sun
    float sky = clouds(p, s.xy), glint = smoothstep(0.09, 0.24, dot(s.xy, vec2(0.6, 0.8)));
    return mix(c, vec3(0.90, 0.97, 1.0), 0.15 * sky + 0.30 * glint * (0.45 + 0.55 * sky));
  }`,
  `vec3 eye(vec3 c){ return pow(1.0 - exp(-c * 1.55), vec3(0.5)); }`
);
