/* Wind: light, 2 m/s, to where the clouds go. Dragon trees on a green high plain, shadows of clouds sailing over it (scripts/dev/dragon-trees-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return breeze(at, far, 45.); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 9.) * mix(.18, .30, uLight) * smoothstep(20., 120., far);
  return desertAir(light, at, dir, 60000.);
}
`;

export const load = loadPlate("dragon-trees", { shader, drift: [0.12, 0.1, 0.04] });
