/* Tea on the hills of Munnar in Kerala (scripts/dev/tea-hills-scene.py): mist in the valleys, the shadows of clouds.
 * Wind: light, 2 m/s, the way the clouds go (DOWNWIND, sky.ts). From up here a leaf that trembles moves by less than a dot,
 * so none does: what one sees is mist sliding along the valleys and the shadows of clouds crossing the hills. */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${HEIGHTS}
vec2 stir(vec2 at, float far) { return at; }
// how far the air reaches at an edge: between twigs the land behind shows, though the distance there says "twig"
float beyond(vec2 at, float z) {
  vec2 d = 1.5 / uPlate;
  float most = z, next = z; // the second farthest of its neighbours: one dot alone is a gap in a crown, not the land behind
  for (int i = 0; i < 4; i++) {
    float o = far(at + (i < 2 ? vec2(d.x, 0.) : vec2(0., d.y)) * (i % 2 == 0 ? 1. : -1.));
    if (o > 50000.) continue; // never the sky
    if (o > most) { next = most; most = o; } else if (o > next) next = o;
  }
  return min(next, 6800.); // the farthest hill
}
// mist that fills the valleys to one height, so that the hills stand out of it: 0 none, 1 nothing to see behind it. Its banks lie
// across the view, long and low, and slide with the wind; its top is uneven by a few metres
float lying(vec3 dir, float far, float low, float thick) {
  float through = 1., a = 340.;
  float drift = DOWNWIND * uTime * 2.4; // metres
  for (int i = 0; i < 30; i++) {
    float b = min(a * 1.12, far);
    if (b <= a) break;
    float mid = (a + b) * .5, high = uEye + dir.z * mid;
    vec2 p = vec2(dir.x * mid - drift, dir.y * mid);
    float bank = noise(p / vec2(1500., 420.)) * .62 + noise(p / vec2(520., 210.) + vec2(uTime * .004, .3)) * .38;
    float torn = noise(vec2(p.x / 170., high / 16. + mid / 240.) + vec2(0., uTime * .012)) - .5;
    float v = bank - .5;
    through *= exp(-clamp(.62 + 2.1 * v, .06, 1.7) * thick * under(uEye + dir.z * a, uEye + dir.z * b, low + 46. * v + 17. * torn, 11.) * (b - a));
    a *= 1.12;
  }
  return 1. - through;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float lum = dot(light, vec3(.2126, .7152, .0722));
  if (far > 50000.) return mix(light, mix(vec3(lum), light, .82) / (1. + max(lum - .40, 0.) * .62), uLight);
  light = mix(light, mix(vec3(lum), light, .88), uLight);
  float near = beyond(at, far);
  light *= mix(1., mix(.42, 1., cloudShade(dir, near, 900.)), uLight);
  // toward the sunrise, on the left, the damp air is rose; on the other side blue
  float east = smoothstep(.30, -.45, dir.x);
  vec3 air = mix(mix(vec3(.080, .098, .135), vec3(.150, .108, .125), east), vec3(.56, .66, .73), uLight);
  vec3 milk = mix(mix(vec3(.120, .140, .180), vec3(.215, .165, .180), east), vec3(.84, .88, .90), uLight);
  light = airlight(light, dir, near, mix(24000., 34000., uLight), air);
  return mix(light, milk, min(lying(dir, near, mix(-112., -122., uLight), mix(.0040, .0036, uLight)), .94));
}
`;

export const load = loadPlate("tea-hills", { shader, drift: [0.4, 0.4, 0.15] });
