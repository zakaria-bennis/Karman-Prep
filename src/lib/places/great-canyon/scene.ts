/* The Grand Canyon as measured, from its south rim (scripts/dev/great-canyon-scene.py). Cloud shadows cross it by
 * day, the air wanders in its depths, and the old tree on the rim stirs. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  float leaf = smoothstep(.08, .36, mask(at));
  float gust = noise(vec2(uTime * .012, uTime * .005) + at * .2) - .5;
  return at + leaf * vec2(gust * .0050 + sin(uTime * 1.2 + at.x * 60. + at.y * 31.) * .00035,
                          sin(uTime * .9 + at.x * 73.) * .00022);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 58000.) return light;
  light = lifted(light, .4);
  vec2 ground = dir.xy * far;
  // shadows of clouds, a kilometre or two across, crossing in some minutes
  float cloud = noise(ground / 26000. + vec2(.4 + uTime * .00100, uTime * .00042)) * .8
    + noise(ground / 9000. + vec2(uTime * .0021, .3)) * .35 - .575;
  float shade = smoothstep(-.03, .16, cloud) * smoothstep(300., 1500., far);
  light *= mix(vec3(1.), vec3(.50, .56, .66), shade * uLight);
  // clear desert air, fuller in the depths, and it wanders
  float drift = noise(ground / 7000. + vec2(uTime * .0012, uTime * .0005)) - .5;
  float toward = clamp(.5 - dir.x * 1.1, 0., 1.);
  vec3 glow = mix(mix(vec3(.050, .060, .105), vec3(.130, .078, .085), toward), vec3(.36, .47, .64), uLight);
  light = airlight(light, dir, far, mix(95000., 120000., uLight) * (1. - .5 * drift), glow);
  // thin mist lies in the depths and is drawn through them, thicker in the evening
  float high = uEye + dir.z * soft(at);
  vec2 m = dir.xy * (uEye - 1150.) / max(-dir.z, .045) / 9000.; // on one level sheet: the depth picture goes in steps
  float mist = noise(m + vec2(uTime * .0054, uTime * .0017)) * .62 + noise(m * 2.7 + vec2(uTime * .0104, -uTime * .0031)) * .38;
  mist = smoothstep(.40, .78, mist) * smoothstep(1700., 900., high) * smoothstep(1800., 5000., far);
  return mix(light, glow * mix(1.35, 1.1, uLight), mist * mix(.50, .22, uLight));
}
`;

export const load = loadPlate("great-canyon", { shader, drift: [0.22, 0.22, 0.1] });
