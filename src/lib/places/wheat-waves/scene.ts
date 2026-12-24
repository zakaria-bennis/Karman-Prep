/* Wheat hills of the Palouse from Steptoe Butte, on a summer morning (scripts/dev/wheat-waves-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); gentle, 4 m/s: gusts run over the slopes, field after field. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(starless(light, at), mix(.85, .60, uLight));
  if (far > 45000.) return light;
  vec2 p = spot(dir, far);
  light *= 1. + shimmer(p, far, 420.) * .20;
  light *= mix(1., shadow(at, dir, 14500., .50, 500., 1200.), uLight);
  return airlight(light, dir, far, mix(50000., 60000., uLight), mix(vec3(.105, .066, .064), vec3(.50, .53, .55), uLight));
}
`;

export const load = loadPlate("wheat-waves", {
  shader: "#define BREEZE 4. // gentle: gusts run over the wheat\n" + OPEN_LAND + shader,
  drift: [0.6, 0.4, 0.3],
});
