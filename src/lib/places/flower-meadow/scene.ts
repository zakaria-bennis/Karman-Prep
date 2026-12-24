/* Balsamroot and lupine under the Grand Teton on a June morning (scripts/dev/flower-meadow-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); gentle, 3.5 m/s: grass in waves. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { eveningOf, lastSun } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .045) * smoothstep(70., 12., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(light, mix(.62, .76, uLight));
  if (far > 50000.) return light;
  float near = min(behind(at, far), 15500.); // or the edge of the grass turns to specks
  // sun and shadow wander over the meadow and up the mountain
  light *= mix(1., shadow(at, dir, 5200., .55, 25., 160.), uLight);
  light *= 1. + shimmer(spot(dir, near), near, 70.) * .16;
  light = airlight(light, dir, near, mix(110000., 90000., uLight), mix(NIGHT_AIR, vec3(.40, .49, .62), uLight));
  // thistledown in the sun; on this warm night, fireflies
  return fireflies(seeds(light, at, .50, .80), at, .67, .93);
}
`;

// the sun is down behind the meadow: a peach band over the range, and its highest rocks still in the light
const EVENING =
  lastSun(700, 1500) +
  eveningOf({
    band: [0.2, 0.12, 0.085],
    above: [0.034, 0.05, 0.078],
    at: 0.16,
    thick: 0.1,
    high: 0.6,
    side: -0.1,
    land: [0.62, 0.66, 0.78],
    own: 0.7,
    snow: [0.012, 0.01, 0.016],
  });

export const load = loadPlate("flower-meadow", {
  shader: `#define CLOUDS vec2(.30, .55)
${OPEN_LAND}${shader}${EVENING}`,
  drift: [0.03, 0.02, 0.012],
});
