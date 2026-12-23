/* Horseshoe Bend as measured, from its rim (scripts/dev/river-bend-scene.py). The river slides round the tower,
 * and cloud shadows cross the plateau by day. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
float wet(vec2 at) { return smoothstep(.62, .95, mask(at)); }
// slow gleams far below: long, soft, carried round the bend about the foot of the tower
vec2 gleam(vec2 p) {
  vec2 q = p - vec2(-60., 640.);
  float turn = atan(q.x, q.y), r = length(q);
  vec2 s = vec2(0.);
  float bent = noise(p / 420.) * 22. + noise(p / 130.) * 8.;
  for (int i = 0; i < 4; i++) {
    float n = float(i), k = floor(38. * pow(1.62, n));
    float w = turn * k + r * (.035 + .02 * n) + bent + 6.2832 * fract(uTime * (.045 + .012 * n));
    s += vec2(cos(w), cos(w * .5 + 1.7 * n)) * pow(.8, n);
  }
  return s;
}
vec2 stir(vec2 at, float far) {
  float w = wet(at);
  if (w <= 0.) return at;
  vec3 dir = look(at);
  vec2 off = gleam(dir.xy * (uEye - 954.) / max(-dir.z, .02)) * vec2(.00030, .00055) * w;
  return at + off * wet(at + off);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = lifted(light, 1.45);
  if (far > 48000.) {
    vec3 low = mix(vec3(.170, .125, .190), vec3(.74, .77, .80), uLight);
    return mix(light, low, .5 * smoothstep(.05, .0, dir.z));
  }
  vec2 ground = dir.xy * far;
  float w = wet(at);
  if (w > 0.) light *= 1. + w * .035 * gleam(ground).x;
  float cloud = noise(ground / 14000. + vec2(.55 + uTime * .00095, uTime * .0004)) * .8
    + noise(ground / 5200. + vec2(uTime * .0017, .3)) * .35 - .575;
  float shade = smoothstep(-.02, .17, cloud) * smoothstep(120., 600., far);
  light *= mix(vec3(1.), vec3(.52, .58, .68), shade * uLight * (1. - .6 * w));
  float air = min(far, 20000.) * mix(.000050, .000020, uLight) + under(uEye, uEye + dir.z * far, 1010., 60.) * min(far, 3000.) * mix(.000085, .000006, uLight);
  vec3 veil = mix(vec3(.105, .095, .155), vec3(.62, .70, .80), uLight);
  return mix(veil, light, exp(-air));
}
`;

export const load = loadPlate("river-bend", { shader, drift: [0.28, 0.28, 0.13] });
