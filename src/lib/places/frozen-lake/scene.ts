/* Standing on the clear ice of Saint Mary Lake while the wind draws snow over it (scripts/dev/frozen-lake-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { BLOWN_SNOW, GLITTER, SKYLINE } from "@/lib/places/winter";

const shader =
  BLOWN_SNOW +
  GLITTER +
  SKYLINE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  far = solid(at, far);
  float snow = dot(light, vec3(.33));
  light *= 1. + 1.6 * glitter(at, far, mix(snow * 9., snow, uLight));
  float veil = blown(dir, vec2(2.3, -.75)) * smoothstep(1100., 500., far);
  return mix(light, mix(vec3(.115, .125, .140), vec3(.86, .82, .80), uLight), veil * mix(.24, .13, uLight));
}
`;

export const load = loadPlate("frozen-lake", { shader, drift: [0.12, 0.1, 0.03] });
