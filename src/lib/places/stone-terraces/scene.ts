/* A hill of white stone, tier over tier of pools, seen across the lowest (scripts/dev/stone-terraces-scene.py).
 * Wind: light, 1.5 metres a second, from the right, as the clouds go. The water is warm: in the cool evening it steams. */
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";
import { ALIVE } from "@/lib/places/streamsAlive";

const shader = /* glsl */ `
#define CURRENT 0.
#define REACH .02
#define BED 0.
${STREAM}
${ALIVE}
// where a dot of the near pool lies, in metres; the others are too far off for their ripples to be seen
vec2 lies(vec2 at) { return onWater(look(at), 0.); }
float near(vec2 at) { return smoothstep(.745, .775, at.y); }
// a breath of wind that wanders over the pools
float breath(vec2 p) { return .35 + 1.1 * smoothstep(.40, .70, noise(p / vec2(61., 83.) - DOWNWIND * vec2(uTime * .012, 0.))); }
vec2 stir(vec2 at, float far) {
  vec2 to = at;
  float w = wet(at) * (1. - smoothstep(.1, .4, white(at))) * near(at);
  if (w > 0.) {
    vec2 p = lies(at);
    to += mirrored(at, ripples(p, far) * .0020 * breath(p)) * w;
  }
  return to;
}
/** Water as thin as a coat that slides down over the stone, half a metre in a second: its small waves catch the light. */
float sliding(vec2 at, float far) {
  float sum = 0., fast = .55 / (2. * uHalf * far) * uPlate.x / uPlate.y;
  for (int i = 0; i < 2; i++) {
    float turn = uTime / 1.4 + float(i) * .5 + noise(vec2(at.x * 1.7, .3)), age = fract(turn);
    vec2 p = vec2(at.x, at.y - fast * 1.4 * (age - .5)) / vec2(1., 2.6);
    float own = floor(turn) * .37 + float(i) * .19, large = 11. / clamp(soft(at), 9., 40.);
    float wave = noise(p * 4.3 / large + own) * .6 + noise(p * 9.1 / large - own) * .4;
    sum += (wave - .5) * pow(sin(3.1416 * age), 2.);
  }
  return sum;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sheet = wet(at) * smoothstep(.1, .5, white(at)), pool = wet(at) - sheet;
  if (sheet > 0.) light *= 1. + clamp(sliding(at, far) * 2.6, -.30, .75) * sheet;
  if (pool > 0.) light *= 1. + clamp(ripples(lies(at), far).y * .07, -.25, .25) * pool * near(at);
  // white stone and this blue are strong already: the camera's full colours would make them a postcard
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.72, .60, uLight));
  light = airlight(light, dir, min(far, 400.), 40000., mix(vec3(.020, .028, .036), vec3(.50, .54, .58), uLight));
  // steam: it stands over the pools in thin rags that lean with the wind and are gone a man's height above them
  float deep = min(soft(at), 60.);
  vec2 q = vec2(at.x * 1.3 + DOWNWIND * -uTime * .0050 + at.y * .4, at.y * 1.1 + uTime * .0085);
  float rag = noise(q) * .55 + noise(q * 2.3 + .3) * .30 + noise(q * 5.1 + .7 + vec2(0., uTime * .006)) * .15;
  float steam = smoothstep(.47, .80, rag) * smoothstep(7., 22., deep) * smoothstep(.16, .30, at.y) * smoothstep(.80, .66, at.y);
  return mix(light, mix(vec3(.30, .235, .20), vec3(.86, .88, .90), uLight), steam * mix(.34, .10, uLight));
}
`;

export const load = loadPlate("stone-terraces", { shader, drift: [0.05, 0.05, 0.02] });
