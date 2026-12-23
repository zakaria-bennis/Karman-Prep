/* One sharp peak standing alone over a sea of lower mountains, in deep snow: a clear cold morning, and dusk when the
 * last light is leaving its tip (scripts/dev/sharp-peak-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0045);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - smoothstep(50000., 58000., far), open = isSky(far);
  // clear air, pale where one looks through most of it
  vec3 low = mix(vec3(.050, .052, .092), vec3(.55, .69, .87), uLight);
  light = mix(light, low, open * exp(-max(dir.z, 0.) * mix(9., 15., uLight)) * .92);
  // overhead the dusk is already blue
  vec3 above = mix(vec3(.112, .083, .118), vec3(.022, .032, .068), smoothstep(.02, .32, dir.z));
  light = mix(mix(light, above, open * smoothstep(.0, .10, dir.z) * .82), light, uLight);
  light *= mix(1., mix(.62, 1.04, cloudShade(dir, far, 5200.)), smoothstep(400., 1800., far) * uLight);
  // at dusk the shadow of the earth has climbed all but the highest of it
  float tall = dir.z * far + 90. * (noise(vec2(at.x * 5., at.y * 3.)) - .5);
  vec3 shade = dot(light, vec3(.3, .5, .2)) * vec3(.27, .35, .60);
  light = mix(mix(light, shade, (1. - smoothstep(-190., 170., tall)) * (1. - open)), light, uLight);
  float air = airOver(far, mix(.000030, .000019, uLight), 34000.) * land;
  light = mix(light, low, air);
  light = max(light, low * .94 * step(30000., far) * step(-.03, dir.z) * (1. - smoothstep(-.004, .06, dir.z))); // no dark thread at the horizon
  // mist lying in the deep valleys behind
  float mist = valleyMist(dir, far, 6300., -1150., 190., .00030, 12000.) * land;
  return mix(light, mix(vec3(.048, .054, .096), vec3(.80, .87, .95), uLight), mist * .85);
}
`;

export const load = loadPlate("sharp-peak", { shader, drift: [0.12, 0.12, 0.05] });
