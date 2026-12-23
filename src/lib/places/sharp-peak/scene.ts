/* One sharp peak standing alone over a sea of lower mountains, in snow: a clear cold morning, and dusk when the last
 * light is leaving its tip (scripts/dev/sharp-peak-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0045) * uLight;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (isSky(far) > .5) return light;
  light *= mix(1., mix(.55, 1.04, cloudShade(dir, far, 5200.)), smoothstep(400., 1800., far) * uLight);
  // at dusk the shadow of the earth has climbed all but the highest of it
  float tall = dir.z * far + 90. * (noise(vec2(at.x * 5., at.y * 3.)) - .5);
  vec3 shade = dot(light, vec3(.3, .5, .2)) * vec3(.30, .37, .56);
  light = mix(mix(light, shade, 1. - smoothstep(-190., 170., tall)), light, uLight);
  return airlight(light, dir, far, mix(110000., 85000., uLight), mix(vec3(.058, .050, .072), vec3(.34, .46, .64), uLight));
}
`;

export const load = loadPlate("sharp-peak", { shader, drift: [0.12, 0.12, 0.05] });
