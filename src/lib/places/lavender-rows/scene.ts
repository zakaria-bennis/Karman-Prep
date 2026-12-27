/* Rows of lavender at sunset on a plateau in Provence (scripts/dev/lavender-rows-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); gentle, 3.5 m/s: grass in waves. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .035) * smoothstep(60., 10., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(starless(light, at), mix(.86, .66, uLight));
  vec3 sky = light;
  // the pink of the evening sky lies on the flowers too
  light *= mix(vec3(1.10, .97, .95), vec3(1.), max(uLight, smoothstep(22000., 34000., far)));
  // or the edge of the rows turns to specks; but the sky behind a leaf lends it no mist
  float near = behind(at, far);
  near = near > far * 3. ? far : near;
  light *= 1. + shimmer(spot(dir, near), near, 60.) * .16;
  light += vec3(.0056, .0041, .0068) * uLight; // the sky looks into the shade between the rows
  // the last light hangs in the air
  light = airlight(light, dir, near, mix(70000., 48000., uLight), mix(vec3(.070, .046, .072), vec3(.25, .19, .23), uLight));
  return mix(light, sky, smoothstep(22000., 34000., far));
}
`;

export const load = loadPlate("lavender-rows", {
  // the nearest rows are two strides away: a wider drift would smear the ground behind them
  shader: OPEN_LAND + shader,
  drift: [0.012, 0.012, 0.006],
});
