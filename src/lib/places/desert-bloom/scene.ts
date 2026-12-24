/* Namaqualand in flower after rain, stirred by a light wind (scripts/dev/desert-bloom-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { eveningOf } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return breeze(at, far, 26.); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 8.) * mix(.14, .30, uLight) * smoothstep(20., 200., far);
  return desertAir(light, at, dir, 120000.);
}
`;

const EVENING = eveningOf({
  band: [0.17, 0.066, 0.042],
  above: [0.028, 0.024, 0.048],
  at: 0.02,
  thick: 0.1,
  high: 0.4,
  side: 0.3,
  land: [0.54, 0.45, 0.48],
  own: 0.6,
  snow: [0, 0, 0],
});

export const load = loadPlate("desert-bloom", {
  shader: shader + EVENING,
  drift: [0.05, 0.05, 0.02],
});
