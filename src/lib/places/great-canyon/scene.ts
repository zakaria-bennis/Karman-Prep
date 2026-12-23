/* The Grand Canyon as measured, from its south rim (scripts/dev/great-canyon-scene.py). Cloud shadows cross it by
 * day; at dusk the haze gathers in its depths, and the old tree on the rim stirs. */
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
  light = lifted(light, .5);
  if (far > 58000.) {
    // the last of the sky meets the haze
    vec3 low = mix(vec3(.165, .125, .195), vec3(.74, .76, .80), uLight);
    return mix(light, low, .55 * smoothstep(.055, .0, dir.z));
  }
  vec2 ground = dir.xy * far;
  float high = uEye + dir.z * far;
  // shadows of clouds, a kilometre or two across, crossing in ten minutes
  float cloud = noise(ground / 26000. + vec2(.4 + uTime * .00060, uTime * .00025)) * .8
    + noise(ground / 9000. + vec2(uTime * .0011, .3)) * .35 - .575;
  float shade = smoothstep(-.03, .16, cloud) * smoothstep(300., 1500., far);
  light *= mix(vec3(1.), vec3(.50, .56, .66), shade * uLight);
  // blue air, thicker the deeper and the farther
  float deep = under(uEye, high, 1500., 170.);
  float drift = noise(ground / 7000. + vec2(uTime * .0012, uTime * .0005)) - .5;
  float air = far * (mix(.000020, .000015, uLight) + deep * mix(.000040, .000013, uLight) * (1. + 2.4 * drift));
  float toward = clamp(.5 - dir.x * 1.1, 0., 1.);
  vec3 veil = mix(mix(vec3(.062, .070, .135), vec3(.140, .088, .125), toward), vec3(.60, .69, .82), uLight);
  return mix(veil, light, exp(-air));
}
`;

export const load = loadPlate("great-canyon", { shader, drift: [0.3, 0.3, 0.14] });
