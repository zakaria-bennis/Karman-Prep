/* Slow dark water under golden trees, with their leaves lying on it (scripts/dev/autumn-brook-scene.py).
 * Wind: light, 1.5 metres a second, from the left. */
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";
import { ALIVE } from "@/lib/places/streamsAlive";

const shader = /* glsl */ `
#define CURRENT .3
#define REACH .014
#define BED .22
${STREAM}
${ALIVE}
vec2 stir(vec2 at, float far) {
  vec2 to = at + lean(at, far, .0015);
  float w = wet(at);
  if (w > 0.) to += waves(at, far, .0062) * w * (1. - white(at)) * wet(at + vec2(0., .005)) * wet(at - vec2(0., .005));
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = carried(light, at, 2.6);
  float beam = noise(vec2(at.x * 1.6 - at.y * .8 + uTime * .0015, uTime * .0021)) - .5;
  light *= 1. + beam * .26 * smoothstep(6., 40., far);
  // maples against the sun are strong already: the camera's full colours would burn them out
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.62, .55, uLight));
  light = leaves(light, at, vec3(.60, .10, .02), vec3(.75, .42, .05), 6., mix(.05, .60, uLight));
  return airlight(light, dir, min(far, 400.), 20000., mix(vec3(.008, .010, .012), vec3(.50, .54, .58), uLight));
}
`;

export const load = loadPlate("autumn-brook", { shader, drift: [0.03, 0.03, 0.012] });
