/* Half Dome from the high side, with Yosemite's great valley opening behind it: a clear morning, and a night by the
 * moon (scripts/dev/granite-dome-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (isSky(far) > .5) return light;
  // the pines' own shade, opened a little so that words on the glass over it stay readable; a phone shows mostly pines
#ifdef SMALL
  light = dappled(lifted(light, 1.1), 2.1);
#else
  light = dappled(lifted(light, .8), .45);
#endif
  // the shadows of clouds cross the ridges, by sun and by moon
  light *= mix(1., mix(.55, 1.04, cloudShade(dir, far, 3600.)), smoothstep(150., 900., far) * mix(.6, 1., uLight));
  vec3 air = mix(vec3(.013, .018, .028), vec3(.27, .37, .52), uLight);
  light = airlight(light, dir, far, mix(120000., 105000., uLight), air);
  // thin mist, that wanders in the low ground at night
  float mist = valleyMist(dir, far, 2500., -420., 130., .00040, 5200.) * (1. - uLight);
  return mix(light, air * 1.7, mist * .55);
}
`;

export const load = loadPlate("granite-dome", { shader, drift: [1.6, 1.4, 0.5] });
