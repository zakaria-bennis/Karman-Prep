/* Half Dome from the high side, with Yosemite's great valley opening behind it: a clear morning, and a night by the
 * moon (scripts/dev/granite-dome-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { eveningOf, lastSun } from "@/lib/places/evening";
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

// the last sun on the dome, the earth's blue shadow behind it
const EVENING =
  lastSun(-60, 420, [3.6, 1.35, 0.35], 0.009) +
  eveningOf({
    band: [0.16, 0.1, 0.095],
    above: [0.036, 0.052, 0.088],
    at: 0.13,
    thick: 0.09,
    high: 0.7,
    side: 0.2,
    land: [0.56, 0.62, 0.84],
    own: 0.6,
    snow: [0.014, 0.012, 0.018],
  });

export const load = loadPlate("granite-dome", { shader: shader + EVENING, drift: [1.6, 1.4, 0.5] });
