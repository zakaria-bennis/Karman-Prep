/* The stone needles (scripts/dev/stone-needles-scene.py): a breeze goes through the trees between the blades, shadows of
 * clouds pass over them one after another, and thin warm haze stands in the gaps. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  float leaf = smoothstep(.08, .36, mask(at));
  float gust = noise(vec2(uTime * .013, uTime * .005) + at * .25) - .5;
  return at + leaf / (1. + far * .012) * vec2(gust * .0090 + sin(uTime * 1.2 + at.x * 47. + at.y * 23.) * .0005,
                                              sin(uTime * .9 + at.x * 61.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  light = lifted(light, .5);
  vec2 p = dir.xy * far;
  float cloud = noise(p / 1900. + vec2(uTime * .0062, uTime * .0016)) * .65 + noise(p / 760. + vec2(uTime * .0100, .3)) * .35;
  light *= 1. - mix(.22, .42, uLight) * smoothstep(.46, .62, cloud) * smoothstep(10., 70., far);
  // the haze in the gaps drifts, so blade stands out from blade
  float toward = pow(clamp(.62 + dir.x * .75, 0., 1.), 2.); // the sun stands to the right
  vec3 air = mix(vec3(.030, .040, .062), mix(vec3(.52, .62, .72), vec3(.94, .86, .70), toward), uLight);
  float body = noise(vec2(dir.x * 2.1 + uTime * .0035, dir.z * 3.4 + far / 420.));
  float thick = (.55 + .9 * body) * (1. - exp(-max(far - 25., 0.) / 1500.)) * .85;
  return mix(light, air, clamp(thick, 0., .88));
}
`;

export const load = loadPlate("stone-needles", { shader, drift: [0.25, 0.25, 0.12] });
