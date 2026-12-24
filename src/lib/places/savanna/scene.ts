/* Umbrella thorns in dry grass before Kilimanjaro, late in the day (scripts/dev/savanna-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); gentle, 3.5 m/s: grass in waves. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .05) * smoothstep(70., 12., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  float near = behind(at, far); // or the edge of the grass turns to specks
  light *= 1. + shimmer(spot(dir, near), near, 60.) * .16;
  light *= mix(1., shadow(at, dir, 4200., .5, 40., 400.), uLight);
  // the dust of the plain makes its air a little warmer than mountain air
  return airlight(light, dir, near, mix(130000., 175000., uLight), mix(NIGHT_AIR, vec3(.47, .49, .56), uLight));
}
`;

export const load = loadPlate("savanna", {
  shader: OPEN_LAND + shader,
  drift: [0.06, 0.04, 0.02],
});
