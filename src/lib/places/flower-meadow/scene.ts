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
  float shade = clouded(ground, 5200., .56);
  shade = mix(1., shade, smoothstep(25., 160., far) * uLight);
  light *= shade * (1. + shimmer(ground, far, 70.) * .16);
  float air = haze(dir, far, mix(.000060, .000050, uLight), 900.);
  light = mix(light, mix(vec3(.030, .046, .072), vec3(.42, .53, .68), uLight), air);
  // at night thin mist lies along the foot of the woods
  float up = uEye + dir.z * far;
  float roll = two(vec2(at.x * .8, up * .004 + .3), vec2(-.0011, .0004));
  float mist = smoothstep(260., 900., far) * smoothstep(3200., 1500., far) * smoothstep(.36, .7, roll);
  return mix(light, mix(vec3(.040, .058, .082), vec3(.60, .67, .74), uLight), mist * mix(.42, .10, uLight));
}
`;

export const load = loadPlate("flower-meadow", { shader: OPEN_LAND + shader, drift: [0.03, 0.02, 0.012] });
