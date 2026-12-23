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
  light = lifted(carried(light, at, 1.5), 1.9); // by day the shade opens a little, so words over it read
  // sunlight wanders over the ground as the crowns move in the wind
  float beam = noise(vec2(at.x * 1.7 + at.y * .9 + uTime * .0016, uTime * .0023)) - .5;
  light *= 1. + beam * .28 * smoothstep(4., 20., far);
  return airlight(light, dir, min(far, 400.), 5200., mix(vec3(.006, .008, .010), vec3(.30, .36, .36), uLight));
}
`;

export const load = loadPlate("forest-stream", { shader, drift: [0.05, 0.05, 0.025] });
