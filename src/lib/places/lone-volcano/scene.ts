/* A lone volcano over its forests, from a slope in flower: early sun by day, a clear moonlit night
 * (scripts/dev/lone-volcano-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0050) + wind(at, far, 200., .0022);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - smoothstep(12000., 17000., far);
  light = lifted(light, .65); // the forest in shade, so words on the glass over it stay readable by day
  light *= mix(1., mix(.60, 1.04, cloudShade(dir, far, 6400.)), smoothstep(150., 900., far) * mix(.55, 1., uLight));
  float air = airOver(far, mix(.000040, .000038, uLight), 11000.);
  float sun = exp(-pow(at.x * 1.5, 2.));
  light = mix(light, mix(vec3(.030, .044, .068), mix(vec3(.40, .50, .64), vec3(.82, .68, .52), sun), uLight), air);
  // mist wakes in the valley and climbs between the trees
  float mist = valleyMist(dir, far, 330., -330., 46., .0011, 5200.) * land;
  vec3 white = mix(vec3(.060, .080, .112), mix(vec3(.60, .67, .76), vec3(1.02, .85, .66), sun), uLight);
  return mix(light, white, mist * .85);
}
`;

export const load = loadPlate("lone-volcano", { shader, drift: [0.16, 0.14, 0.06] });
