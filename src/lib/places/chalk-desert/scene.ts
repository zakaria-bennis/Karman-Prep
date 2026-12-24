/* Wind: fresh, 9 m/s, to where the clouds go, and so the sand runs. White chalk carved into mushrooms, western Egypt (scripts/dev/chalk-desert-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return at; } // nothing grows here
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .5);
  light *= 1. - land * shadows(p, 14.) * mix(.08, .22, uLight) * smoothstep(20., 160., far);
  // the sand flies no higher than a knee: over the floor, never up a rock
  vec2 q = vec2(p.x * windward(), p.y);
  float low = 1. - smoothstep(.25, .9, tall(at));
  light = drifting(light, running(q, far) * low * land * (1. - smoothstep(500., 1500., far)) * .8);
  return desertAir(light, at, dir, 60000.);
}
`;

export const load = loadPlate("chalk-desert", { shader, drift: [0.14, 0.1, 0.05] });
