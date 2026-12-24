/* A stone lantern by a small dark pond, under red maples (scripts/dev/moss-garden-scene.py).
 * Wind: hardly any, from the left: a leaf now and then. */
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";
import { ALIVE } from "@/lib/places/streamsAlive";

const shader = /* glsl */ `
#define CURRENT 0.
#define REACH .02
#define BED 0.
${STREAM}
${ALIVE}
// a breath of wind that wanders over the pond
float breath(vec2 at, float far) {
  return smoothstep(.45, .75, noise(vec2((at.x - .5) * .7 - uTime * .0024, log(far) * .24 + uTime * .0011)));
}
vec2 stir(vec2 at, float far) {
  vec2 to = at + lean(at, far, .0014);
  float w = wet(at);
  if (w > 0.) {
    vec2 by = waves(at, far, .0040) * smoothstep(90., 6., far) * (.35 + 1.1 * breath(at, far));
    by += rings(onWater(look(at), 0.), vec4(-2.4, 5.5, 2., 10.), 11., .0060);
    // never reach onto a stalk or the far bank
    to += by * w * wet(at + by) * wet(at + by * 2.);
  }
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float w = wet(at);
  light = mix(light, mix(vec3(.012, .019, .030), vec3(.42, .46, .50), uLight), w * breath(at, far) * .04);
  // red maples in the sun are strong already: the camera's full colours would make them a postcard
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.85, .62, uLight));
  light = leaves(light, at, vec3(.52, .055, .018), vec3(.60, .22, .03), 6., mix(.05, .55, uLight));
  return airlight(light, dir, min(far, 400.), 20000., mix(vec3(.008, .010, .014), vec3(.50, .54, .58), uLight));
}
`;

export const load = loadPlate("moss-garden", { shader, drift: [0.035, 0.035, 0.015] });
