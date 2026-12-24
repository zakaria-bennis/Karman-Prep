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
// how much of the place round a dot is sky: the skyline would go in steps if its haze began from one dot to the next
float open(vec2 at) {
  float sky = 0.;
  for (int i = -2; i <= 2; i++)
    sky += step(58000., far(at + vec2(float(i) * .9, 0.) / uPlate)) + step(58000., far(at + vec2(0., float(i) * .7) / uPlate));
  return sky / 10.;
}
vec3 canyon(vec3 light, vec2 at, vec3 dir, float far) {
  light = lifted(light, .4);
  // the last sun is as red on the rim's pale stone as on all the rest, and no brighter
  // and thin cloud before it dims it here and there, slowly
  float evening = 1. - uLight, rim = smoothstep(900., 250., far);
  light *= mix(vec3(1.), vec3(.66, .58, .52), evening * rim);
  // the ridge before us was measured from the air, too coarse for its ledges and scrub: they are drawn in finely
  float ridge = evening * smoothstep(300., 700., far) * smoothstep(5200., 2200., far);
  float ledges = noise(vec2(at.x * 4.3, at.y * 17.)) * .5 + noise(vec2(at.x * 9., at.y * 13.) + .3) * .5 - .5;
  light *= 1. + ridge * clamp(ledges * 2.6, -.42, .5) + ridge * .22;
  light = mix(light, vec3(dot(light, vec3(.3, .55, .15))), evening * .16);
  light *= 1. - evening * .42 * smoothstep(.42, .66, noise(dir.xy * far / 21000. + vec2(uTime * .0014, uTime * .0004))) * smoothstep(2500., 6000., far);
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
  float mist = noise(m + vec2(uTime * .0034, uTime * .0011)) * .62 + noise(m * 2.7 + vec2(uTime * .0072, -uTime * .0021)) * .38;
  // by day in loose veils; in the evening no veil has an edge: the deeper a place lies, the more of it there is
  float veils = smoothstep(.40, .78, mist), deeps = max(.55 + 3.0 * (noise(m * .7 + vec2(uTime * .0032, uTime * .0010)) - .5), .05);
  mist = mix(deeps * smoothstep(1900., 700., high), veils * smoothstep(1700., 900., high), uLight) * smoothstep(1800., 5000., far);
  return mix(light, glow * mix(1.2, 1.1, uLight), clamp(mist, 0., 1.) * mix(.46, .22, uLight));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sky = abs(dir.z) < .06 ? open(at) : step(58000., far);
  return sky > .99 ? light : mix(canyon(light, at, dir, far > 58000. ? 30000. : far), light, sky);
}
`;

export const load = loadPlate("great-canyon", { shader, drift: [0.22, 0.22, 0.1] });
