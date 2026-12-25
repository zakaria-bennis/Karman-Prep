/* The South Fiord of Lake Te Anau from the forest on its southern wall, by day and under the moon (scripts/dev/fjord-scene.py).
 * One wind for all of it: from the left, 4 metres a second at the water and 9 up where the clouds are. */
import { WATER } from "@/lib/places/lake/water";
import { eveningOf, lastSun } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  /* glsl */ `
vec2 sway(vec2 at, float far) {
  // the near leaves in the wind
  float close = smoothstep(160., 40., far) * smoothstep(.99, .8, at.y);
  float gust = noise(vec2(uTime * .017 - at.x * .3, uTime * .006)) - .5;
  // boughs in two seconds, twigs in one
  float bough = sin(uTime * 3.1 + noise(at * 3.) * 14.) * .00045, twig = sin(uTime * 6.3 + noise(at * 17.) * 19.) * .00028;
  return vec2(gust * .0018 + bough + twig, (bough - twig) * .4) * close;
}
vec2 stir(vec2 at, float far) {
  return at + ripple(at, 9., .0015) + sway(at, far);
}
// the shadows of the clouds go over the land as fast as the clouds do: 1 in the sun, 0 under the thickest of them
float open(vec3 dir, float far) {
  vec2 p = (dir.xy * far - vec2(9. * uTime, 0.)) / vec2(5200., 8200.);
  float cloud = noise(p) * .60 + noise(p * 2.7 + .31) * .28 + noise(p * 6.1 + .57) * .12;
  return smoothstep(.66, .40, cloud);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the night sky over it a little grayer than the others
  if (far > 50000.) return mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.70, 1., uLight));
  float water = mask(at);
  if (water > .5) far = reach(at);
  vec3 calm = light;
  light = alive(light, at, 9., .030);
  light += (light - calm) * (1. - uLight) * 1.6; // by night one sees the waves by their gleam alone
  // gusts darken the water where they touch it and run on with the wind
  vec2 p = (dir.xy * far - vec2(4. * uTime, 0.)) / vec2(900., 380.);
  float gust = smoothstep(.40, .68, noise(p) * .62 + noise(p * 2.9 + .4) * .38);
  light *= 1. + water * mix(.34, .20, uLight) * (gust - .45);
  light.r = mix(light.r, min(light.r, light.g * .92), water);
  // in one place the picture's mirror caught a rosy cloud that does not stand in its sky
  float rosy = water * uLight * smoothstep(.10, .03, length((at - vec2(.385, .615)) * vec2(1.5, 1.)));
  light = mix(light, dot(light, vec3(.2126, .7152, .0722)) * vec3(.42, 1.02, 1.55), .85 * rosy);
  light *= mix(vec3(mix(.50, .56, uLight)) + vec3(-.02, .0, .05), vec3(1.10), open(dir, far) * (1. - .5 * water) + .5 * water);
  // moonlight takes the yellow out of a forest: the camera's full colours would leave the far slopes as green as by day
  float gray = dot(light, vec3(.2126, .7152, .0722)), yellow = smoothstep(0., .5, (light.g - light.b) / (gray + .002));
  light = mix(light, gray * vec3(.80, .97, 1.20), .72 * yellow * (1. - uLight));
  // the forest at our feet, by day: sun on the leaves
  light *= 1. + .75 * uLight * (1. - water) * smoothstep(1500., 250., far);
  light = lifted(light * mix(1.18, 1., uLight), .050 * uLight);
  return airlight(light, dir, far, 100000., mix(vec3(.010, .013, .019), vec3(.30, .38, .50), uLight));
}
`;

// the sun has gone behind the hills, a pale gold gap in the west, its last light on the snow of the far peaks
// the clouds of the day, dark and light turned about, would stand in that sky like cut paper: thin ones of its own instead
const EVENING =
  "#undef CLOUDS_BY_DAY\n" +
  lastSun(700, 1500, [2.6, 1.1, 0.35], 0.012) +
  eveningOf({
    band: [0.21, 0.15, 0.07],
    above: [0.03, 0.056, 0.074],
    at: 0.09,
    thick: 0.08,
    high: 0.6,
    side: -0.12,
    land: [0.6, 0.68, 0.72],
    own: 0.6,
    snow: [0.01, 0.01, 0.012],
  }) +
  "#define CLOUDS_BY_DAY\n";

export const load = loadPlate("fjord", { shader: shader + EVENING, drift: [0.12, 0.08, 0.05] });
