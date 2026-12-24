/* A shallow stream over round stones, under a roof of tree ferns (scripts/dev/fern-stream-scene.py).
 * Wind: light, 1.5 metres a second, from the left. */
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";
import { ALIVE } from "@/lib/places/streamsAlive";

const shader = /* glsl */ `
#define CURRENT .7
#define REACH .026
#define BED .08
${STREAM}
${ALIVE}
vec2 stir(vec2 at, float far) {
  vec2 to = at + lean(at, far, .0015);
  float w = wet(at);
  if (w > 0.) to += waves(at, far, .0016) * w * (1. - white(at)) * wet(at + vec2(0., .004));
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = carried(light, at, 1.5);
  // sunlight wanders over the ground as the crowns move in the wind
  float beam = noise(vec2(at.x * 1.7 + at.y * .9 + uTime * .0016, uTime * .0023)) - .5;
  light *= 1. + beam * .28 * smoothstep(4., 20., far);
  // so much green is strong already: the camera's full colours would make it a toy
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.80, .60, uLight));
  return airlight(light, dir, min(far, 400.), 9000., mix(vec3(.006, .008, .010), vec3(.30, .36, .36), uLight));
}
`;

export const load = loadPlate("fern-stream", { shader, drift: [0.03, 0.03, 0.012] });
