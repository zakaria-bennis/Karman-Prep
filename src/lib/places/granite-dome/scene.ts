/* Half Dome from the high side, with Yosemite's great valley opening behind it: a clear morning, and a night by the
 * moon (scripts/dev/granite-dome-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0055) * uLight;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (isSky(far) > .5) return light;
  // the shadows of clouds cross the ridges, by sun and by moon
  light *= mix(1., mix(.55, 1.04, cloudShade(dir, far, 3600.)), smoothstep(150., 900., far) * mix(.6, 1., uLight));
  return airlight(light, dir, far, mix(120000., 105000., uLight), mix(vec3(.013, .018, .028), vec3(.27, .37, .52), uLight));
}
`;

export const load = loadPlate("granite-dome", { shader, drift: [1.6, 1.4, 0.5] });
