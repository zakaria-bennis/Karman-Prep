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
  vec2 q = p - vec2(-55., 841.);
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
  if (far > 48000.) return light;
  vec2 ground = dir.xy * far;
  float w = wet(at);
  light = dappled(lifted(light, 1.6), 1.4);
  // the sunlit rock across the river throws its warm light into the shade
  light += uLight * (1. - w) * vec3(.0340, .0187, .0130) * exp(-dot(light, vec3(.3, .55, .15)) / .07);
  if (w > 0.) light *= (1. + w * .05 * gleam(ground).x) * (1. + .32 * w * uLight);
  // the shadows of clouds cross the plateau and the tower
  float cloud = noise(ground / 14000. + vec2(.55 + uTime * .00095, uTime * .0004)) * .8
    + noise(ground / 5200. + vec2(uTime * .0017, .3)) * .35 - .575;
  float shade = smoothstep(-.02, .17, cloud) * smoothstep(120., 600., far);
  light *= mix(vec3(1.), vec3(.76, .80, .86), shade * uLight * (1. - .6 * w));
  // this red rock is so strong already that the camera's full colours would burn it out
  float grey = dot(light, vec3(.2126, .7152, .0722));
  light = mix(vec3(grey), light, mix(.8, .62, uLight)) * (1. - .16 * uLight * smoothstep(.08, .4, grey));
  return airlight(light, dir, far, mix(110000., 140000., uLight), mix(vec3(.085, .062, .090), vec3(.42, .52, .66), uLight));
}
`;

export const load = loadPlate("river-bend", { shader, drift: [0.24, 0.24, 0.1] });
