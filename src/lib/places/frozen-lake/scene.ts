/* Standing on the clear ice of Saint Mary Lake while the wind draws snow over it (scripts/dev/frozen-lake-scene.py). */
import { eveningOf } from "@/lib/places/evening";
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

const EVENING = eveningOf({
  band: [0.34, 0.18, 0.04],
  above: [0.034, 0.036, 0.054],
  at: 0.04,
  thick: 0.12,
  high: 0.45,
  side: 0.05,
  land: [0.5, 0.47, 0.54],
  own: 0.35,
  snow: [0.03, 0.014, 0.004],
  water: 0.7,
  where: "level",
  filmed: true,
});

export const load = loadPlate("frozen-lake", {
  shader: shader + EVENING,
  drift: [0.12, 0.1, 0.03],
});
