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
  band: [0.24, 0.135, 0.045],
  above: [0.028, 0.056, 0.062],
  at: 0.03,
  thick: 0.09,
  high: 0.4,
  side: 0.3,
  land: [0.66, 0.6, 0.56],
  own: 0.6,
  snow: [0.02, 0.012, 0.006],
});

export const load = loadPlate("desert-bloom", {
  shader: shader + EVENING,
  drift: [0.05, 0.05, 0.02],
});
