/* A great dune and its hollow, under the slow shadows of clouds (scripts/dev/dunes-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return sky(at, .006); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .95);
  light *= 1. - land * shadows(p, 7.) * mix(.12, .22, uLight);
  return desertAir(light, at, dir, 150000.);
}
`;

export const load = loadPlate("dunes", { shader, drift: [0.3, 0.25, 0.12] });
