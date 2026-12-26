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
  z = min(next, 6800.); // the farthest hill
  // the file keeps distances in steps of four in a hundred: evened out over the same slope, or each step is a line in the mist
  float sum = z, n = 1.;
  for (int i = 0; i < 20; i++) {
    float a = float(i) * 2.39996, reach = 14. * sqrt((float(i) + .5) / 20.);
    float o = far(at + vec2(cos(a), sin(a)) * reach / uPlate), same = step(abs(log(o / z)), .085);
    sum += o * same;
    n += same;
  }
  return sum / n;
}
// mist that fills the valleys to one height, so that the hills stand out of it: 0 none, 1 nothing to see behind it. Its banks lie
// across the view, long and low, and slide with the wind; its top is uneven by a few metres
float lying(vec3 dir, float far, float low, float thick) {
  if (far <= 340.) return 0.;
  // the steps end exactly where the land is, so they change smoothly along a hill and never lie on it as level lines
  float through = 1., a = 340., longer = pow(far / 340., 1. / 26.);
  float drift = DOWNWIND * uTime * 2.4; // metres
  for (int i = 0; i < 26; i++) {
    float b = a * longer;
    float mid = (a + b) * .5, high = uEye + dir.z * mid;
    vec2 p = vec2(dir.x * mid - drift, dir.y * mid);
    float bank = noise(p / vec2(1500., 420.)) * .62 + noise(p / vec2(520., 210.) + vec2(uTime * .004, .3)) * .38;
    float torn = noise(vec2(p.x / 420., high / 16. + mid / 240.) + vec2(0., uTime * .012)) - .5;
    float v = bank - .5;
    through *= exp(-clamp(.62 + 2.1 * v, .06, 1.7) * thick * under(uEye + dir.z * a, uEye + dir.z * b, low + 46. * v + 17. * torn, 11.) * (b - a));
    a = b;
  }
  return 1. - through;
}
// the light of the hour before sunrise, by where one looks: gold and rose toward the sun, on the left, and low; blue away from it.
// The sky, the damp air and the mist all have it, for it is one light
vec3 dawn(vec3 dir) {
  float east = smoothstep(.36, -.44, dir.x);
  vec3 c = mix(vec3(.105, .140, .200), vec3(.200, .165, .185), smoothstep(0., .5, east));
  return mix(c, vec3(.400, .235, .150), smoothstep(.45, 1., east));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float lum = dot(light, vec3(.2126, .7152, .0722));
  if (far > 50000.) {
    vec3 day = mix(vec3(lum), light, .82) / (1. + max(lum - .40, 0.) * .62);
    // low down the haze takes the clouds in, and glows as the mist below it does
    vec3 low = light;
    vec3 glow = dawn(dir) * 1.25;
    low = mix(vec3(lum), low, 1.22) * mix(vec3(1.), glow / dot(glow, vec3(.2126, .7152, .0722)), .45);
    low = mix(low, glow, exp(-max(dir.z, 0.) / .055) * .62);
    return mix(max(low, 0.), day, uLight);
  }
  light = mix(light, mix(vec3(lum), light, .88), uLight);
  float near = beyond(at, far);
  light *= mix(1., mix(.42, 1., cloudShade(dir, near, 900.)), uLight);
  vec3 sun = dawn(dir);
  vec3 air = mix(sun * .72, vec3(.60, .67, .70), uLight), milk = mix(sun * 1.18, vec3(.84, .88, .90), uLight);
  light = airlight(light, dir, near, mix(26000., 34000., uLight), air);
  return mix(light, milk, min(lying(dir, near, -122., .0036), .94));
}
`;

export const load = loadPlate("tea-hills", { shader, drift: [0.4, 0.4, 0.15] });
