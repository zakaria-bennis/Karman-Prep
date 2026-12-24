/* Rose water behind a shore of white salt, by day and in a rose and violet dusk (scripts/dev/pink-lake-scene.py). */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + ripple(at, 3.6, .004);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float grey = dot(light, vec3(.2126, .7152, .0722));
  if (far > 50000.) return mix(vec3(grey), light, mix(.90, .80, uLight));
  // a pink lake is pale to the eye, palest where one sees the sand through it
  float near = smoothstep(60., 9., far) * mask(at);
  light = mix(vec3(grey), light, mix(.86, .84 - .16 * near, uLight)) * (1. + .10 * near * uLight);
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
  light *= 1. + middle * .55 * (close - .5);
  vec3 sky = mix(vec3(.20, .11, .15), vec3(.40, .52, .66), uLight);
  light = mix(light, sky, middle * .18 * smoothstep(.47, .66, close));
  light = mix(light, sky, open * .42 * smoothstep(.50, .64, lane)) * (1. + open * .20 * (lane - .5) * 2.);
  return airlight(light, dir, far, 60000., mix(vec3(.010, .013, .019), vec3(.36, .42, .50), uLight));
}
`;

export const load = loadPlate("pink-lake", { shader, drift: [0.08, 0.07, 0.03] });
