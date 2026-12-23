/* What the lakes share (lake, fjord, crater-lake, meadow-tarn, glacier-lagoon, island-lake): how still water moves in a
 * picture of it. Pieces of GLSL for a place's `stir` and `live` (lib/places/plate.ts). */
const n = (v: number) => (Number.isInteger(v) ? `${v}.` : `${v}`);

/** `along(x, speed)`: a slow swell from side to side. `breath(at, far)`: a breath of wind that wanders over the water, 0 to 1.
 *  `ripple(at, far, near, fades)`: how far to look aside at a point of the water; ripples shrink with distance and come
 *  slowly toward the eye. `near`: their size close by; `fades`: metres to where they die away.
 *  `lifted(light, much)`: opens the shadows, so words on glass over them stay easy to read. */
export const WATER = /* glsl */ `
vec3 lifted(vec3 light, float much) {
  return light + vec3(.94, 1., 1.06) * much * exp(-dot(light, vec3(.3, .55, .15)) * 11.);
}
// how far off the water is at a point of it: exact, where the picture's own distances go in steps
float reach(vec2 at) {
  vec3 d = look(at);
  return uEye * length(d) / max(-d.z, .0004);
}
float along(float x, float speed) { return noise(vec2(x, uTime * speed)) - .5; }
float breath(vec2 at, float far) {
  if (mask(at) > .01) far = reach(at);
  vec2 p = vec2((at.x - .5) * 1.1 - uTime * .0021, log(far) * .22 + uTime * .0009);
  return smoothstep(.46, .74, noise(p * vec2(.55, 1.)));
}
vec2 ripple(vec2 at, float far, float near, float fades) {
  float water = mask(at);
  if (water < .01) return vec2(0.);
  far = reach(at);
  vec2 p = vec2((at.x - .5) * 3.1, log(far) * .9);
  float a = noise(p + vec2(uTime * .0031, uTime * .0105)) - .5;
  float b = noise(p * 2.3 - vec2(uTime * .0062, -uTime * .0170)) - .5;
  float c = noise(p * vec2(4.1, 6.3) + vec2(uTime * .0090, uTime * .0290)) - .5;
  float size = near * smoothstep(fades, fades * .03, far) + near * .15 * smoothstep(fades * 3., fades * .7, far);
  vec2 by = vec2((b + c * .6) * .28, a * .8 + b * .8 + c * .7) * size * (.55 + 1.1 * breath(at, far));
  // never reach onto a stone or the far shore
  return by * water * mask(at + by) * mask(at + by * 2.);
}
`;

export interface Bank {
  /** How far off it hangs, in metres: only what is farther away is veiled. */
  far: number;
  /** The height of its middle, and how thick it is up and down. */
  high: number;
  thick: number;
  /** How wide its drifts are, and how much of it there is, 0 to 1. */
  wide: number;
  much: number;
}

/** `banks(at, dir, far)`: how much of the view thin mist or low cloud takes, 0 to 1. */
export const mist = (banks: Bank[]) => /* glsl */ `
float bank(vec2 at, vec3 dir, float far, float d, float high, float thick, float wide, float much) {
  float swell = noise(vec2(dir.x / dir.y * d / wide * 1.7 - uTime * .0007, d * .0071)) - .5;
  float z = (uEye + dir.z / dir.y * d - high) / thick - swell * 2.6;
  if (abs(z) > 3.) return 0.;
  vec2 p = vec2(dir.x / dir.y * d / wide - uTime * .0009, z * .05 + d * .0137);
  float n = noise(p) * .58 + noise(p * vec2(2.7, 2.) + vec2(-uTime * .0014, uTime * .0011)) * .28
          + noise(p * vec2(7.1, 4.6) + vec2(-uTime * .0021, -uTime * .0016)) * .14;
  return smoothstep(d * .72, d * 1.15, far) * smoothstep(.74 - much * .5, 1.02 - much * .5, n + .12 * (1. - z * z)) * exp(-z * z);
}
float banks(vec2 at, vec3 dir, float far) {
  float through = 1.;
${banks.map((b) => `  through *= 1. - .8 * bank(at, dir, far, ${[b.far, b.high, b.thick, b.wide, b.much].map(n).join(", ")});`).join("\n")}
  return 1. - through;
}
`;
