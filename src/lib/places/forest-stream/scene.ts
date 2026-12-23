/* A small stream coming down mossy steps through old firs, sun or moonlight falling through the air between them
 * (scripts/dev/forest-stream-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";

const shader = /* glsl */ `
#define CURRENT .7
#define REACH .026
#define BED .08
${STREAM}
${SHADE}
vec2 stir(vec2 at, float far) {
  vec2 to = at + wind(at, far, .0011);
  float w = wet(at);
  if (w > 0.) to += waves(at, far, .0016) * w * (1. - white(at)) * wet(at + vec2(0., .004));
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = lifted(carried(light, at, 1.5), .3); // by day the shade opens a little, so words over it read
  // thin mist that wanders between the trunks, and the light in it breathing
  float d = clamp(far, 0., 90.);
  float roll = noise(vec2(at.x * .8 - uTime * .0019, at.y * .9 + uTime * .0008)) * .6
             + noise(vec2(at.x * 2.1 + uTime * .0027, at.y * 1.7 - uTime * .0013)) * .4;
  float mist = smoothstep(9., 60., d) * smoothstep(.30, .75, roll) * .26;
  float beam = noise(vec2(at.x * 1.7 + at.y * .9 + uTime * .0016, uTime * .0023)) - .5;
  light *= 1. + beam * .30 * smoothstep(8., 40., d);
  return mix(light, mix(vec3(.034, .046, .062), vec3(.62, .66, .56), uLight), mist);
}
`;

export const load = loadPlate("forest-stream", { shader, drift: [0.05, 0.05, 0.025] });
