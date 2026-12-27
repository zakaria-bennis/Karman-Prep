/* The moor in August, its heather in flower, under Buachaille Etive Mor (scripts/dev/highlands-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); gentle, 3.5 m/s: grass in waves. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { eveningOf } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .022) * smoothstep(60., 10., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the rock is gray: what the heather lends it, the camera would make pink
  light = calm(light, mix(1., mix(.70, .46, smoothstep(700., 1800., far) * step(far, 50000.)), uLight));
  if (far > 50000.) return light;
  float near = min(behind(at, far), 9000.); // or the edge of the grass turns to specks
  // breaks in the cloud: sunlight walks over the moor and up the mountain
  light *= mix(1., shadow(at, dir, 3600., .34, 20., 200.), uLight);
  light *= 1. + shimmer(spot(dir, near), near, 60.) * .10;
  return airlight(light, dir, near, mix(75000., 70000., uLight), mix(NIGHT_AIR, vec3(.42, .50, .62), uLight));
}
`;

const EVENING = eveningOf({
  band: [0.26, 0.105, 0.03],
  above: [0.03, 0.04, 0.056],
  at: 0.02,
  thick: 0.15,
  high: 0.6,
  side: 0.5,
  land: [0.72, 0.63, 0.66],
  own: 0.85,
  snow: [0, 0, 0],
});

export const load = loadPlate("highlands", {
  shader: OPEN_LAND + shader + EVENING,
  drift: [0.05, 0.03, 0.018],
});
