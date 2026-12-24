/* Rose water behind a shore of white salt, by day and in a rose and violet dusk (scripts/dev/pink-lake-scene.py). */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + ripple(at, 3.6, .004);
}
// how near the brine is to a point of the crust: salt drinks, and turns dark and rosy long before the water's edge
float soaked(vec2 at, float far) {
  float reaches = .10 / max(far, 4.), wide = uPlate.x / uPlate.y, sum = 0.;
  for (int i = 0; i < 14; i++) {
    float n = float(i), a = n * 2.4 + noise(at * 9.) * 6.28, r = reaches * sqrt((n + .5) / 14.);
    sum += mask(at + vec2(cos(a), sin(a) * wide * .45) * r);
  }
  return sum / 14.;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float grey = dot(light, vec3(.2126, .7152, .0722));
  if (far > 50000.) return mix(vec3(grey), light, mix(.90, .80, uLight));
  // a pink lake is pale to the eye, palest where one sees the sand through it
  float near = smoothstep(60., 9., far) * mask(at);
  light = mix(vec3(grey), light, mix(.86, .84 - .16 * near, uLight)) * (1. + .10 * near * uLight);
  // from the brine to the dry crust there is no line, only a wet seam as uneven as the crust
  float dry = 1. - mask(at), wet = far < 60. ? soaked(at, far) : 0.;
  float ragged = noise(at * vec2(13., 21.)) * .5 + noise(at * vec2(47., 71.)) * .5;
  light *= mix(vec3(1.), mix(vec3(.46, .36, .42), vec3(.80, .66, .64), uLight), dry * smoothstep(.02, .62, wet + (ragged - .5) * .5 * step(.004, wet)));
  // where the brine is only a film, the salt under it is as wet as the seam beside it
  float film = mask(at) * smoothstep(45., 25., far) * smoothstep(.045, .12, grey) * (1. - uLight);
  light *= mix(vec3(1.), vec3(.50, .40, .46), film);
  light *= mix(mix(.80, 1., mask(at)), 1., uLight); // after sunset the ground is darker than the sky
  vec3 calm = light;
  light = alive(light, at, 3.6, .020);
  light += (light - calm) * (1. - uLight) * .8; // in the last light one sees the waves by their gleam
  // the wind draws the open water into long level streaks: where it is rough the rose of the lake shows, where it lies smooth
  // the sky; they lie closer together the farther off, and go with the wind
  vec2 p = dir.xy * mix(far, reach(at), step(.5, mask(at))) - vec2(3. * uTime, 0.);
  float lane = noise(p / vec2(620., 74.)) * .56 + noise(p / vec2(210., 23.) + .37) * .29 + noise(p / vec2(90., 8.5) + .71) * .15;
  // close by the lanes are short and faint
  float close = noise(p / vec2(66., 7.5) + .13) * .6 + noise(p / vec2(19., 2.6) + .52) * .4;
  float open = mask(at) * smoothstep(30., 90., far), middle = mask(at) * smoothstep(12., 22., far) * (1. - open);
  light *= 1. + middle * mix(.30, .55, uLight) * (close - .5);
  vec3 sky = mix(vec3(.20, .11, .15), vec3(.40, .52, .66), uLight);
  light = mix(light, sky, middle * mix(.08, .18, uLight) * smoothstep(.47, .66, close));
  light = mix(light, sky, open * mix(.16, .42, uLight) * smoothstep(.50, .64, lane)) * (1. + open * .20 * (lane - .5) * 2.);
  return airlight(light, dir, far, 60000., mix(vec3(.010, .013, .019), vec3(.36, .42, .50), uLight));
}
`;

export const load = loadPlate("pink-lake", { shader, drift: [0.08, 0.07, 0.03] });
