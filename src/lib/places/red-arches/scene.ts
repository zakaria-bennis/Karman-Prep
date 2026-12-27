/* Wind: light, 3 m/s, to where the clouds go. A canyon at sunrise through an arch of red rock (scripts/dev/red-arches-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .5);
  light *= 1. - land * shadows(p, 34.) * .46 * uLight * smoothstep(60., 400., far);
  return desertAir(light, at, dir, 110000.);
}
`;

export const load = loadPlate("red-arches", { shader, drift: [0.045, 0.045, 0.02] });
