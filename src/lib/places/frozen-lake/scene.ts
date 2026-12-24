/* Standing on the clear ice of Saint Mary Lake while the wind draws snow over it (scripts/dev/frozen-lake-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { BLOWN_SNOW, GLITTER, SKYLINE, SLOW_SKY } from "@/lib/places/winter";

const shader =
  BLOWN_SNOW +
  GLITTER +
  SLOW_SKY +
  SKYLINE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + cloudward(at, .007 * uLight);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  far = solid(at, far);
  float snow = dot(light, vec3(.33));
  light *= 1. + 3.2 * glitter(at, far, mix(snow * 9., snow, uLight));
  float veil = blown(dir, vec2(2.3, -.75)) * smoothstep(1100., 500., far);
  return mix(light, mix(vec3(.115, .125, .140), vec3(.80, .82, .87), uLight), veil * .3);
}
`;

export const load = loadPlate("frozen-lake", { shader, drift: [0.12, 0.1, 0.03] });
