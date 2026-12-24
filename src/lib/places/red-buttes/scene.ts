/* Eagle Mesa and its spire over open desert, with cloud shadows crossing it (scripts/dev/red-buttes-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return mix(at, breeze(at, far, 90.), leafy(at)); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .4);
  light *= 1. - land * shadows(p, 20.) * mix(.14, .30, uLight) * smoothstep(60., 500., far);
  light = drifting(light, running(p, far) * (1. - smoothstep(60., 400., far)) * land * .7);
  return desertAir(light, at, dir, 170000.);
}
`;

export const load = loadPlate("red-buttes", { shader, drift: [0.16, 0.12, 0.05] });
