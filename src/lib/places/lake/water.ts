/* What the lakes share (lake, fjord, crater-lake, meadow-tarn, glacier-lagoon, island-lake): how still water moves in a
 * picture of it. Pieces of GLSL for a place's `stir` and `live` (lib/places/plate.ts). */
const n = (v: number) => (Number.isInteger(v) ? `${v}.` : `${v}`);

/** The water of a lake as it moves: waves of ten lengths, each running at the speed its length gives it, all before one
 *  breeze from the left. Where a wave tilts the mirror, another part of what it mirrors shows; that is all one sees of it.
 *  Close by they are single ripples; far off, where the eye loses them, only the gusts that roughen the water in patches.
 *  `span`: the longest wave in metres (2 on a pond, 30 seen from a mountain); `steep`: how much they tilt, .01 for a near
 *  mirror and .05 in a breeze.
 *  `ripple(at, span, steep)`: how far to look aside at a point of the water. `alive(light, at, span, steep)`: its light:
 *  brighter where a wave faces the sky, dull in the gusts, with glints where it mirrors something bright.
 *  `along(x, speed)`: a slow swell from side to side. `lifted(light, much)`: opens the shadows, so words on glass over them
 *  stay easy to read. */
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
// a breath of wind that wanders over the water, 0 to 1
float gusts(vec2 p, float span) {
  p /= span * 26.;
  float t = uTime * 1.6 / (span * 26.);
  float wide = noise(vec2(p.x * .5 - t * .5, p.y)), small = noise(vec2(p.x * 1.4 - t * 1.4, p.y * 3.1 + 2.7 + t * .3));
  return smoothstep(.38, .66, wide * .62 + small * .38);
}
// the slope of the water: to the right, and away from the eye; and the gust there
vec3 tilt(vec2 at, float span, float steep) {
  vec3 d = look(at);
  float down = max(-d.z, .0006);
  vec2 p = d.xy / down * uEye;
  float r = length(p), dot_ = 2. * uHalf / uSize.x * r * sqrt(1. + r * r / (uEye * uEye));
  float gust = gusts(p, span);
  // no wave is a ruled line: they bend, and come in groups
  vec2 bend = vec2(noise(p / (span * 9.)), noise(p.yx / (span * 9.) + .37)) - .5;
  vec2 slope = vec2(0.);
  float size = span;
  for (int i = 0; i < 10; i++) {
    float n = float(i), k = 6.2832 / size;
    float way = .35 + 1.05 * sin(n * 2.4 + .8);
    vec2 to = vec2(cos(way), sin(way));
    float across = 2. * uHalf / uSize.x * r;
    // a wave of a few points on the screen would only break the picture into grains
    float seen = smoothstep(7., 22., size / mix(across, dot_, abs(to.y)));
    // each at the speed of its own length, so long ones overtake short ones; their groups come on at half that speed
    float place = k * dot(p, to) + 6. * dot(bend, vec2(sin(n * 1.7), cos(n * 2.9))) + n * 2.1, run = sqrt(9.81 * k) * uTime;
    float phase = place - mod(run, 6.2832);
    float group = .45 + .55 * sin(place * .137 - mod(run * .0685, 6.2832) + n * 1.3);
    slope += to * cos(phase) * group * seen * (1. - .055 * n);
    size *= .68;
  }
  return vec3(slope * steep * .55 * (.35 + 1.1 * gust), gust);
}
vec2 ripple(vec2 at, float span, float steep) {
  float water = mask(at);
  if (water < .01) return vec2(0.);
  vec2 slope = tilt(at, span, steep).xy;
  // a mirror turned by an angle shows what lies twice that angle off, up and down; to the side hardly anything, the less the
  // flatter one looks along the water: so what it shows is drawn out downwards and never sideways
  vec3 d = look(at);
  vec2 by = vec2(slope.x * max(-d.z, 0.) / length(d), slope.y) * 2. / (2. * uHalf) * vec2(1., uPlate.x / uPlate.y);
  by = clamp(by, -.03, .03);
  // never reach onto a stone or the far shore
  return by * water * mask(at + by) * mask(at + by * 2.);
}
vec3 alive(vec3 light, vec2 at, float span, float steep) {
  float water = mask(at);
  if (water < .01) return light;
  vec3 s = tilt(at, span, steep);
  float face = clamp(s.y / steep, -1.5, 1.5);
  float bright = dot(light, vec3(.3, .55, .15));
  float glint = smoothstep(.75, 1.5, abs(face) + .4 * s.z) * smoothstep(.25, 1.1, bright);
  return light * (1. + water * (.13 * face + .15 * (s.z - .4) + .55 * glint));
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
