/* Ripe grass in the wind on the high plain below the Crestone peaks (scripts/dev/golden-steppe-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); gentle, 3.5 m/s: grass in waves. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .06) * smoothstep(110., 15., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(light, mix(1., .78, uLight));
  if (far > 50000.) return light;
  float near = min(behind(at, far), 26000.); // or the edge of the grass turns to specks
  // the wind itself can be seen here: pale waves run over the grass
  light *= 1. + shimmer(spot(dir, near), near, 48.) * .20;
  light *= mix(1., shadow(at, dir, 5200., .42, 60., 500.), uLight);
  return airlight(light, dir, near, mix(110000., 160000., uLight), mix(NIGHT_AIR, vec3(.40, .48, .60), uLight));
}
`;

export const load = loadPlate("golden-steppe", {
  shader: OPEN_LAND + shader,
  drift: [0.05, 0.03, 0.02],
});
