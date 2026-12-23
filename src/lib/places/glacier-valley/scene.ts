/* A great glacier curving down from the high peaks, from a stony rim above it: a bright cold noon, and the blue hour
 * after sunset (scripts/dev/glacier-valley-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0055) + wind(at, far, 130., .0022);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - smoothstep(50000., 58000., far);
  light *= mix(1., mix(.56, 1.05, cloudShade(dir, far, 9000.)), smoothstep(150., 900., far) * uLight);
  // cold air pours down the ice: a thin low haze with the light of the sky in it
  float air = airOver(far, mix(.000034, .000026, uLight), 34000.) * land;
  light = mix(light, mix(vec3(.030, .041, .068), vec3(.50, .60, .73), uLight), air);
  float mist = valleyMist(dir, far, 900., -150., 26., .00034, 9000.) * land;
  return mix(light, mix(vec3(.040, .053, .084), vec3(.80, .85, .91), uLight), mist * .8);
}
`;

export const load = loadPlate("glacier-valley", { shader, drift: [0.35, 0.3, 0.12] });
