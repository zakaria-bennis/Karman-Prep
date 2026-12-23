/* Low among the flowers of an alpine meadow, under the measured Wilder Kaiser (scripts/dev/flower-meadow-scene.py). */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  float near = smoothstep(70., 12., far);
  return at + sway(at, far, .045) * near + skies(at, .007);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  vec2 ground = spot(dir, far);
  // sun and shadow wander over the meadow and up the mountain
  float shade = clouded(ground, 5200., .68);
  shade = mix(1., shade, smoothstep(25., 160., far) * uLight);
  light *= shade * (1. + shimmer(ground, far, 70.) * .16);
  // the moon too goes behind thin cloud, here and there
  light *= mix(mix(.62, 1.10, clouded(ground + at * 900., 2600., 0.)), 1., uLight);
  float air = haze(dir, far, mix(.000045, .000062, uLight), 900.);
  light = mix(light, mix(vec3(.030, .046, .072), vec3(.42, .53, .68), uLight), air);
  // at night thin mist lies along the foot of the woods
  float mist = veil(at, .53, .075, 250., 1100.);
  return mix(light, mix(vec3(.040, .058, .082), vec3(.60, .67, .74), uLight), mist * mix(.34, .10, uLight));
}
`;

export const load = loadPlate("flower-meadow", {
  shader: `#define CLOUDS vec2(.30, .55)
${OPEN_LAND}${shader}`,
  drift: [0.03, 0.02, 0.012],
});
