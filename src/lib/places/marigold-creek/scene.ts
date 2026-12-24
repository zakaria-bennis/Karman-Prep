/* A clear spring creek between banks of yellow flowers (scripts/dev/marigold-creek-scene.py).
 * Wind: a breeze, 2 metres a second, from the left; it bends the flowers in gusts and carries the clouds. */
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";
import { ALIVE } from "@/lib/places/streamsAlive";

const shader = /* glsl */ `
#define CURRENT .45
#define REACH .024
#define BED .10
${STREAM}
${ALIVE}
vec2 stir(vec2 at, float far) {
  vec2 to = at + lean(at, far, .0019);
  float w = wet(at);
  if (w > 0.) to += waves(at, far, .0018) * w * (1. - white(at)) * wet(at + vec2(0., .004));
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = carried(light, at, 1.2);
  // the shadow of a cloud goes over the meadow now and then
  float cloud = noise(vec2(at.x * .5 - uTime * .006, .4 + log(far + 1.) * .05)) - .5;
  light *= 1. + cloud * .22 * step(far, 5000.) * uLight;
  // flowers, new leaves and a clear bed are strong already: the camera's full colours would make them a postcard
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.80, .66, uLight));
  return airlight(light, dir, min(far, 400.), 14000., mix(vec3(.006, .009, .014), vec3(.36, .44, .52), uLight));
}
`;

export const load = loadPlate("marigold-creek", { shader, drift: [0.035, 0.04, 0.014] });
