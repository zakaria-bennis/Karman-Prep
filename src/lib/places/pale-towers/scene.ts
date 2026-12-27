/* A ring of pale granite towers over a high meadow, in the middle of the day and in the last pink light
 * (scripts/dev/pale-towers-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + wind(at, far, 120., .0026);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (isSky(far) > .5) return light;
  // clouds go over, and their shade with them
  light *= mix(1., mix(.55, 1.04, cloudShade(dir, far, 5200.)), smoothstep(150., 900., far) * uLight);
  light = calmed(lifted(light, .55), .42); // the wood's shade opened a little, so words on the glass over it stay readable
  vec3 air = mix(vec3(.058, .050, .072), vec3(.28, .39, .56), uLight);
  light = airlight(light, dir, far, mix(90000., 110000., uLight), air);
  // thin mist, that wanders in the low ground at night
  float mist = valleyMist(dir, far, 700., 32., 45., .0015, 1500.) * (1. - uLight);
  return mix(light, air * 1.7, mist * .7);
}
`;

export const load = loadPlate("pale-towers", { shader, drift: [0.12, 0.12, 0.05] });
