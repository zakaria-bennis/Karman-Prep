/* Half Dome from the high side, with Yosemite's great valley opening behind it: early sun by day, a clear moonlit
 * night with mist filling the valley (scripts/dev/granite-dome-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0055);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - smoothstep(50000., 58000., far);
  light = lifted(light, .45);
  // the shadows of clouds cross the ridges, and open on the dome
  light *= mix(1., mix(.62, 1.05, cloudShade(dir, far, 3600.)), smoothstep(150., 900., far) * mix(.5, 1., uLight));
  float sun = exp(-pow(at.x * 1.3, 2.));
  // night's own blue; and what little land lies past the last haze is lost in it
  light *= mix(vec3(.62, .78, 1.22) * .82, vec3(1.), max(uLight, 1. - isSky(far)));
  float lost = smoothstep(30000., 48000., far) * (1. - smoothstep(-.034, -.022, dir.z));
  float air = airOver(far, mix(.000048, .000030, uLight), 40000.) * land;
  light = mix(light, mix(vec3(.028, .042, .070), mix(vec3(.50, .60, .70), vec3(.84, .76, .62), sun), uLight), max(air, lost * .96));
  float mist = valleyMist(dir, far, 2500., -640., 90., .00036, 7000.) * land;
  vec3 white = mix(vec3(.058, .080, .118), mix(vec3(.70, .77, .84), vec3(1.0, .90, .74), sun), uLight);
  return mix(light, white, mist * .85);
}
`;

export const load = loadPlate("granite-dome", { shader, drift: [1.6, 1.4, 0.5] });
