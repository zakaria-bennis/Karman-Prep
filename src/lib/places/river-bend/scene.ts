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
  vec2 off = gleam(dir.xy * (uEye - 954.) / max(-dir.z, .02)) * vec2(.00008, .00014) * w;
  return at + off * wet(at + off);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 48000.) return light;
  vec2 ground = dir.xy * far;
  float w = wet(at);
  light = dappled(lifted(light, 1.6), 1.4);
  // the sunlit rock across the river throws its warm light into the shade
  light += uLight * (1. - w) * vec3(.0340, .0187, .0130) * exp(-dot(light, vec3(.3, .55, .15)) / .07);
  if (w > 0.) {
    // the river goes by: long gleams, patches the wind has ruffled drifting down it, and small glints within them
    // (laid on the water's own level: the depth picture goes in steps)
    vec2 river = dir.xy * (uEye - 954.) / max(-dir.z, .02), q = river - vec2(-55., 841.);
    vec2 along = vec2(atan(q.x, -q.y) * -330. + uTime * 1.7, length(q));
    float ruffled = smoothstep(.42, .66, noise(along / vec2(610., 150.)) * .6 + noise(along / vec2(190., 64.) + .3) * .4);
    vec2 g = gleam(river);
    // (only light travels: the bed, its weed and its stones stay where they are)
    light *= (1. + .32 * w * uLight) * (1. + w * .022 * g.x);
    light = mix(light, light * vec3(1.16, 1.22, 1.20) + vec3(.004, .010, .010) * mix(.5, 1., uLight), w * ruffled * mix(.7, .9, uLight));
    // small waves catch the light: the steep sides of two wide patterns of unequal size, laid askew so that neither
    // is ever seen to repeat, and multiplied into the light, so shaded water stays dark
    vec2 a = along / vec2(211., 118.) + vec2(uTime * .0011, .4);
    vec2 b = (along + vec2(along.y, -along.x) * .13) / vec2(157., 89.) + vec2(.3, uTime * .0014);
    float fine = noise(a) - noise(a + vec2(.008, .022)) + noise(b) - noise(b + vec2(-.008, .024));
    light *= 1. + w * (.35 + .65 * ruffled) * clamp(fine, -.12, .3) * 1.15
      * (1. - smoothstep(1100., 1900., far));
  }
  // the shadows of clouds cross the plateau and the tower
  float cloud = noise(ground / 14000. + vec2(.55 + uTime * .0020, uTime * .0008)) * .8
    + noise(ground / 5200. + vec2(uTime * .0038, .3)) * .35 - .575;
  float shade = smoothstep(-.02, .17, cloud) * smoothstep(120., 600., far);
  light *= mix(vec3(1.), vec3(.70, .75, .83), shade * uLight * (1. - .6 * w));
  // this red rock is so strong already that the camera's full colours would burn it out
  float grey = dot(light, vec3(.2126, .7152, .0722));
  light = mix(vec3(grey), light, mix(.8, .62, uLight)) * (1. - .16 * uLight * smoothstep(.08, .4, grey));
  light = airlight(light, dir, far, mix(110000., 140000., uLight), mix(vec3(.085, .062, .090), vec3(.42, .52, .66), uLight));
  // in the evening a little mist comes off the water and is drawn round the bend
  vec2 m = dir.xy * (uEye - 965.) / max(-dir.z, .03) / 900.;
  float mist = noise(m + vec2(uTime * .0052, uTime * .0021)) * .62 + noise(m * 2.6 + vec2(uTime * .0100, -uTime * .0036)) * .38;
  mist = smoothstep(.40, .76, mist) * smoothstep(1120., 950., uEye + dir.z * soft(at)) * smoothstep(220., 420., far);
  return mix(light, vec3(.115, .088, .118), mist * (1. - uLight) * .30);
}
`;

export const load = loadPlate("river-bend", { shader, drift: [0.24, 0.24, 0.1] });
