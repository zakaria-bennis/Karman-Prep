/* Rows of lavender at sunset on a plateau in Provence, Mont Ventoux behind (scripts/dev/lavender-rows-scene.py). */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .035) * smoothstep(60., 10., far) + skies(at, .006);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(light, mix(1., .8, uLight));
  if (far > 45000.) return light;
  float near = behind(at, far); // or the edge of the rows turns to specks
  light *= 1. + shimmer(spot(dir, near), near, 60.) * .16;
  // the last light hangs in the air
  return airlight(light, dir, near, mix(70000., 48000., uLight), mix(NIGHT_AIR, vec3(.62, .44, .46), uLight));
}
`;

export const load = loadPlate("lavender-rows", {
  shader: OPEN_LAND + shader,
  drift: [0.05, 0.05, 0.02],
});
