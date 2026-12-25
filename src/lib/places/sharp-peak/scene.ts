/* One sharp peak standing alone over a sea of lower mountains, in snow: a clear cold morning, and dusk when the last
 * light is leaving its tip (scripts/dev/sharp-peak-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";
import { PLUME } from "@/lib/places/winter";

const shader =
  HEIGHTS +
  PLUME +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the wind takes snow off the crest, and the light shines through it
  float blown = plume(at, vec2(.062, -.014));
  vec3 snow = mix(vec3(.20, .17, .21), vec3(.86, .90, .96), uLight);
  if (isSky(far) > .5) return mix(light, snow, blown * .8);
  light *= mix(1., mix(.74, 1.03, cloudShade(dir, far, 5200.)), smoothstep(400., 1800., far) * uLight);
  // at dusk the shadow of the earth has climbed all but the highest of it
  float tall = dir.z * far + 90. * (noise(vec2(at.x * 5., at.y * 3.)) - .5);
  vec3 shade = dot(light, vec3(.3, .5, .2)) * vec3(.30, .37, .56);
  light = mix(mix(light * 1.5, shade, 1. - smoothstep(-190., 170., tall)), light, uLight);
  vec3 air = mix(vec3(.047, .052, .082), vec3(.30, .43, .62), uLight);
  light = airlight(light, dir, far, 130000., air);
  // morning mist, wandering among the lower mountains
  float mist = valleyMist(dir, far, 2500., -900., 220., .00034, 8000.);
  return mix(mix(light, air * mix(1.5, 1.35, uLight), mist * .62), snow, blown * .8);
}
`;

export const load = loadPlate("sharp-peak", { shader, drift: [0.12, 0.12, 0.05] });
