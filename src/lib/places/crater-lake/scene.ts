/* Lake Rotomahana, its island and the split volcano Tarawera, by day and under the moon (scripts/dev/crater-lake-scene.py). */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + ripple(at, 34., .004);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  float water = mask(at);
  if (water > .5) far = reach(at);
  // by night the waves are seen by their gleam alone, toward the moon on the right
  vec3 calm = light;
  light = alive(light, at, 40., .026);
  light += (light - calm) * (1. - uLight) * mix(1.2, 3.1, smoothstep(.2, 1., at.x));
  return airlight(light, dir, far, 110000., mix(vec3(.010, .013, .019), vec3(.30, .38, .50), uLight));
}
`;

export const load = loadPlate("crater-lake", { shader, drift: [0.12, 0.08, 0.05] });
