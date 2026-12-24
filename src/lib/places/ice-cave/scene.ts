/* Under a glacier, looking out toward the low sun (scripts/dev/ice-cave-scene.py). The mask is where the melt water is. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  float water = mask(at);
  if (water < .01) return at;
  vec2 p = at * vec2(5., 11.);
  vec2 by = vec2(noise(p + uTime * vec2(.010, .034)) - .5, noise(p * 2.1 - uTime * vec2(.013, .047)) - .5) * vec2(.0022, .0046);
  return at + by * water * mask(at + by);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  // clouds pass before the sun up on the glacier: the daylight in the ice swells and sinks, one part after another
  vec3 p = dir * min(far, 60.);
  float slow = noise(p.xy / 21. + uTime * vec2(.0065, .0040)) * .65 + noise(p.zy / 9. - uTime * vec2(.0050, .0090)) * .35;
  float blue = clamp((light.b - light.r) / max(light.b, 1e-3), 0., 1.);
  light *= 1. + (slow - .5) * mix(.55, .85, uLight) * blue;
  // the melt runs down the walls in thin threads that catch the light, and is thrown back from the pools onto the ice
  float run = noise(vec2(p.y * .9 + p.x * .5, p.z * .16 + uTime * .024)) * noise(vec2(p.y * 3.1 - p.x, p.z * .5 + uTime * .061));
  light *= 1. + .9 * smoothstep(.30, .46, run) * blue * smoothstep(40., 6., far);
  float net = abs(noise(p.xy * .22 + uTime * vec2(.011, .007)) - noise(p.xy * .22 + .37 - uTime * vec2(.009, .012)));
  light += light * smoothstep(.055, .0, net) * .55 * smoothstep(2.6, .2, uEye + dir.z * far) * smoothstep(3., 9., far);
  // cold air sinks in from the mouth, and the sun shows it
  float air = noise(vec2(at.x * 1.7 + uTime * .0042, at.y * 2.3 - uTime * .0065)) * .6 + noise(at * 4.7 + uTime * vec2(.0080, -.0030)) * .4;
  float mouth = smoothstep(6., 26., far) * smoothstep(.38, .72, air);
  return light + mix(vec3(.010, .015, .022), vec3(.22, .17, .12), uLight) * mouth * .55;
}
`;

export const load = loadPlate("ice-cave", { shader, drift: [0.1, 0.08, 0.12] });
