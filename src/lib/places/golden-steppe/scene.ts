/* Feather grass in the wind before the snows of the Altai (scripts/dev/golden-steppe-scene.py). */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .075) * smoothstep(110., 15., far) + skies(at, .011);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  float near = behind(at, far); // or the edge of the grass turns to specks
  vec2 ground = spot(dir, near);
  // the wind itself can be seen here: pale waves run over the grass
  light *= 1. + shimmer(ground, near, 48.) * .34;
  light *= mix(1., shadow(at, dir, 5600., .52, 40., 300.), uLight);
  // the moon goes behind thin cloud, here and there
  light *= moon(at, .74, 1.08);
  float air = haze9(at, dir, .000038, 1100.);
  return mix(light, mix(vec3(.030, .046, .074), vec3(.46, .55, .68), uLight), air);
}
`;

export const load = loadPlate("golden-steppe", {
  shader: OPEN_LAND + shader,
  drift: [0.05, 0.03, 0.02],
});
