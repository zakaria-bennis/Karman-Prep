/* Tulip fields in the Dutch polders on an April evening, a windmill far off (scripts/dev/tulip-fields-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); gentle, 3.5 m/s: grass in waves. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .060) * smoothstep(110., 14., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(starless(light, at), mix(1., .74, uLight));
  // a dimmer afterglow, for words stand on it: by how bright it is, so that no leaf keeps a rim
  light /= 1. + dot(light, vec3(.2126, .7152, .0722)) * mix(1.15, 0., uLight);
  vec3 sky = light;
  // or the edge of the flowers turns to specks; and against the sky, no farther than the last trees
  float near = min(behind(at, far), 1600.);
  light *= 1. + shimmer(spot(dir, near), near, 50.) * mix(.30, .12, uLight);
  light *= mix(1., shadow(at, dir, 1500., .45, 30., 200.), uLight);
  light = airlight(light, dir, near, mix(34000., 30000., uLight), mix(vec3(.062, .036, .020), vec3(.60, .54, .50), uLight));
  return mix(light, sky, smoothstep(4000., 12000., far));
}
`;

export const load = loadPlate("tulip-fields", {
  shader: OPEN_LAND + shader,
  drift: [0.01, 0.01, 0.005],
});
