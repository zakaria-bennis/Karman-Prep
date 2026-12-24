/* Eagle Mesa and its spire over open desert, with cloud shadows crossing it (scripts/dev/red-buttes-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { eveningOf, lastSun } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// the bushes sway; the sand, which is red, lies still
vec2 stir(vec2 at, float far) {
  vec3 c = textureLod(uDay, at, 0.).rgb;
  return mix(at, breeze(at, far, 90.), 1. - smoothstep(.17, .30, (c.r - c.g) / (c.r + .03)));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .4);
  light *= 1. - land * shadows(p, 20.) * mix(.14, .30, uLight) * smoothstep(60., 500., far);
  light = drifting(light, running(p, far) * (1. - smoothstep(60., 400., far)) * land * .7);
  return desertAir(light, at, dir, 170000.);
}
`;

// the desert lies in shade already, the buttes still burn
const EVENING =
  lastSun(20, 170, [3.2, 0.8, 0.12], 0.012) +
  eveningOf({
    band: [0.2, 0.1, 0.055],
    above: [0.026, 0.046, 0.07],
    at: 0.05,
    thick: 0.08,
    high: 0.6,
    side: 0.5,
    land: [0.52, 0.5, 0.66],
    own: 0.8,
    snow: [0.006, 0.005, 0.01],
  });

export const load = loadPlate("red-buttes", {
  shader: shader + EVENING,
  drift: [0.16, 0.12, 0.05],
});
