/* The lilac clay hills of Blue Mesa, Arizona (scripts/dev/blue-mesa-scene.py). Wind: gentle, 4 m/s on the ground and 8 where the
   clouds are, to where they sail. By day their shadows cross the hills; dry dust runs low over the level ground between them, in the
   evening too, when the light of the bright clouds overhead comes and goes softly. The clay itself lies still: nothing grows on it. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
const float START = 720.; // metres the clouds have gone when the page opens
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float share, near = exact(at, share);
  if (share <= 0.) return light;
  vec3 own = light;
  float reach = smoothFar(at);
  if (abs(reach - near) > near * .05) reach = near; // on an edge the mean lies between near and far
  vec2 p = ground(dir, reach, .3);
  // it starts where the great hill stands in the sun; far out on the plain the kept distances are too coarse for a shadow's edge
  float cloud = shadows(p + vec2(windward() * -START, 0.), 8.) * smoothstep(20., 160., reach) * smoothstep(9000., 3000., reach);
  light *= mix(vec3(1.), mix(vec3(1.12), vec3(.54, .575, .635), cloud), uLight);
  // after sunset nothing throws a shadow: what lights the land then are the clouds that still glow, and they go by
  light *= 1. + (1. - uLight) * (.13 - .36 * cloud);
  vec2 low = ground(dir, reach, 0.);
  float veil = running(vec2(low.x * windward(), low.y), reach) * mask(at) * smoothstep(60., 140., reach) * smoothstep(1500., 700., reach);
  light = drifting(light, veil * mix(.9, 1.3, uLight));
  // the page's camera makes much of pale lilac: under the sun the clay is a little grayer than that
  light = mix(light, dot(light, vec3(.3, .5, .2)) * vec3(1.04, 1., .95), .15 * uLight);
  vec3 glow = mix(vec3(.150, .140, .165), vec3(.47, .50, .56), uLight);
  light = airlight(light, dir, reach, mix(80000., 130000., uLight), glow);
  return mix(own, light, share);
}
`;

export const load = loadPlate("blue-mesa", { shader, drift: [1.6, 1.4, 0.5] });
