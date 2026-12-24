/* Lake Rotomahana, its island and the split volcano Tarawera, by day and under the moon (scripts/dev/crater-lake-scene.py). */
import { WATER } from "@/lib/places/lake/water";
import { eveningOf } from "@/lib/places/evening";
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

const EVENING = eveningOf({
  band: [0.19, 0.088, 0.036],
  above: [0.026, 0.03, 0.05],
  at: 0,
  thick: 0.075,
  high: 0.4,
  side: -0.35,
  land: [0.5, 0.44, 0.48],
  own: 0.55,
  snow: [0, 0, 0],
  water: 0.9,
});

export const load = loadPlate("crater-lake", {
  shader: shader + EVENING,
  drift: [0.12, 0.08, 0.05],
});
