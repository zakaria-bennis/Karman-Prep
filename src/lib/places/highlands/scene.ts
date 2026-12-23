/* Heather and wet rock under Buachaille Etive Mor (scripts/dev/highlands-scene.py). */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .022) * smoothstep(60., 10., far) + skies(at, .009);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  float near = behind(at, far); // or the edge of the grass turns to specks
  // breaks in the cloud: sunlight walks over the moor and up the mountain
  light *= mix(1., shadow(at, dir, 3600., .34, 20., 200.), uLight);
  light *= 1. + shimmer(spot(dir, near), near, 60.) * .10;
  return airlight(light, dir, near, mix(90000., 70000., uLight), mix(vec3(.016, .020, .027), vec3(.42, .50, .62), uLight));
}
`;

export const load = loadPlate("highlands", {
  shader: OPEN_LAND + shader,
  drift: [0.05, 0.03, 0.018],
});
