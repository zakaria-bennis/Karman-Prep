/* Ice adrift on a glacier's lake under Aoraki / Mount Cook (scripts/dev/glacier-lagoon-scene.py). */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + ripple(at, far, .0046, 320.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  float water = mask(at);
  if (water > .5) far = reach(at);
  light *= 1. + (breath(at, far) - .35) * .12 * water;
  // the dark slopes, opened a little by day as one does with a photograph
  light *= 1. + .7 * uLight * exp(-dot(light, vec3(.3, .55, .15)) * 16.);
  return airlight(light, dir, far, 130000., mix(vec3(.010, .013, .019), vec3(.30, .38, .50), uLight));
}
`;

export const load = loadPlate("glacier-lagoon", { shader, drift: [0.12, 0.08, 0.04] });
