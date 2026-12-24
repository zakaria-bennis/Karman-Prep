/* A crest of white gypsum under a clear sky (scripts/dev/white-sands-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .35);
  light *= 1. - land * shadows(p, 7.) * mix(.10, .12, uLight) * smoothstep(30., 300., far);
  return desertAir(light, at, dir, 150000.);
}
`;

export const load = loadPlate("white-sands", { shader, drift: [0.14, 0.12, 0.06] });
