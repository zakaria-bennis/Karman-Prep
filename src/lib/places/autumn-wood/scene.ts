/* Maples and hornbeams over a hollow deep in fallen leaves, by low sun or by the moon (scripts/dev/autumn-wood-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return breeze(at, mask(at) * smoothstep(.66, .50, at.y));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = opened(wander(light, at, dir, .60, .5) * mix(1., 1.1, uLight), 2.);
  return damp(light, dir, far, vec3(.004, .006, .010), vec3(.50, .47, .42));
}
`;

export const load = loadPlate("autumn-wood", { shader: WOODS + shader, drift: [0.06, 0.09, 0.03] });
