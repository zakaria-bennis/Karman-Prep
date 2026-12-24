/* Tulip fields in the Dutch polders on an April evening, a windmill far off (scripts/dev/tulip-fields-scene.py). */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .022) * smoothstep(40., 6., far) + skies(at, .007);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(light, mix(1., .8, uLight));
  if (far > 12000.) return light;
  float near = behind(at, far); // or the edge of the flowers turns to specks
  light *= 1. + shimmer(spot(dir, near), near, 50.) * .12;
  light *= mix(1., shadow(at, dir, 1500., .45, 30., 200.), uLight);
  return airlight(light, dir, near, mix(16000., 11000., uLight), mix(NIGHT_AIR, vec3(.60, .54, .50), uLight));
}
`;

export const load = loadPlate("tulip-fields", {
  shader: OPEN_LAND + shader,
  drift: [0.04, 0.03, 0.02],
});
