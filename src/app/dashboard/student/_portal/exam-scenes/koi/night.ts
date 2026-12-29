// The koi pond under the moon, with a few candles' warm light on the water.
import { pond } from "./pond";

export const open = pond(
  {
    toSun: [-0.5, 0.42, 0.757],
    sunlight: [0.17, 0.28, 0.34],
    skylight: [0.015, 0.06, 0.09],
    shade: [0.1, 0.15, 0.2],
    tint: [0.004, 0.06, 0.085],
    murk: 0.3,
    fish: 1.75,
    calm: 0.1,
    leaf: [0.36, 0.33, 0.5],
    petal: [0.7, 0.68, 0.76],
    lamp: 0.95,
  },
  `float flame(vec3 lamp, vec2 p, vec2 lean){
    vec2 d = p - lamp.xy; float far = length(d);
    return lamp.z * (0.5 * exp(-far * far * 11.0) + 0.45 * smoothstep(0.05, 0.18, dot(lean, d / max(far, 0.01))) * exp(-far * 2.6));
  }
  vec3 overWater(vec3 c, vec3 s, vec2 p){
    // moonlit cloud on the water, and the moon itself in the waves that lean toward it
    float sky = clouds(p, s.xy), glint = smoothstep(0.10, 0.26, dot(s.xy, vec2(0.6, 0.8)));
    c += vec3(0.030, 0.060, 0.085) * sky * 0.5 + vec3(0.09, 0.14, 0.18) * glint * (0.35 + 0.65 * sky);
    // the moon comes in between trees: the words' side lies in their shade
    c *= mix(0.36, 1.0, smoothstep(0.16, 0.44, p.x / shape));
    // each flame shines back from the waves round it that lean its way
    return c + FLAME * (flame(lampA, p, s.xy) + flame(lampB, p, s.xy) + flame(lampC, p, s.xy));
  }`,
  `vec3 eye(vec3 c){ return pow(1.0 - exp(-c * 1.7), vec3(0.5)); }`
);
