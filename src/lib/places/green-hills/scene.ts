/* Oak ravines and spring grass in the hills of California (scripts/dev/green-hills-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); gentle, 3.5 m/s: grass in waves. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .05) * smoothstep(45., 14., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(light, mix(.72, .64, uLight));
  if (far > 50000.) return light;
  // or the edge of the grass turns to specks; but the sky behind a ridge lends it no mist
  float near = behind(at, far);
  near = min(near > far * 3. ? far : near, 9000.);
  light *= 1. + shimmer(spot(dir, near), near, 90.) * .14;
  light *= mix(1., shadow(at, dir, 6400., .55, 60., 400.), uLight);
  light = airlight(light, dir, near, mix(70000., 60000., uLight), mix(vec3(.062, .046, .066), vec3(.42, .51, .62), uLight));
  return seeds(light, at, .55, .90);
}
`;

export const load = loadPlate("green-hills", {
  shader: OPEN_LAND + shader,
  drift: [0.05, 0.03, 0.02],
});
