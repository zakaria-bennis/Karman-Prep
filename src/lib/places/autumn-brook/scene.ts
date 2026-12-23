/* Slow dark water under golden trees, with their leaves lying on it (scripts/dev/autumn-brook-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";

const shader = /* glsl */ `
#define CURRENT .3
#define REACH .014
#define BED .22
${STREAM}
vec2 stir(vec2 at, float far) {
  vec2 to = at + wind(at, far, .0010);
  float w = wet(at);
  if (w > 0.) to += waves(at, far, .0062) * w * (1. - white(at)) * wet(at + vec2(0., .005)) * wet(at - vec2(0., .005));
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = carried(light, at, 2.6);
  float beam = noise(vec2(at.x * 1.6 - at.y * .8 + uTime * .0015, uTime * .0021)) - .5;
  light *= 1. + beam * .26 * smoothstep(6., 40., far);
  float roll = noise(vec2(at.x * .8 - uTime * .0017, at.y * .9 + uTime * .0007));
  float mist = smoothstep(12., 70., far) * smoothstep(.34, .78, roll) * .18;
  return mix(light, mix(vec3(.036, .046, .060), vec3(.86, .72, .46), uLight), mist);
}
`;

export const load = loadPlate("autumn-brook", { shader, drift: [0.03, 0.03, 0.012] });
