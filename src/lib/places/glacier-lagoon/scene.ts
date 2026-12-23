/* Ice adrift on a glacier's lake under Aoraki / Mount Cook (scripts/dev/glacier-lagoon-scene.py). */
import { mist, WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  mist([
    { far: 7000, high: 1150, thick: 170, wide: 6400, much: 0.62 },
    { far: 3000, high: 520, thick: 90, wide: 3600, much: 0.44 },
    { far: 900, high: 12, thick: 17, wide: 1200, much: 0.52 },
  ]) +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + ripple(at, far, .0046, 320.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sky = step(50000., far), water = mask(at);
  if (water > .5) far = reach(at);
  light *= 1. + (breath(at, far) - .35) * .14 * water;
  vec3 haze = mix(vec3(.055, .062, .105), vec3(.58, .66, .74), uLight);
  light = mix(light, haze, (1. - exp(-far * .000026)) * (1. - sky));
  return mix(light, mix(vec3(.085, .090, .135), vec3(.84, .87, .90), uLight), banks(at, dir, far) * mix(.6, .8, uLight));
}
`;

export const load = loadPlate("glacier-lagoon", { shader, drift: [0.12, 0.08, 0.04] });
