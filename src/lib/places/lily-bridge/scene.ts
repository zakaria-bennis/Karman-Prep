/* A small old bridge over a pond full of water lilies, between weeping willows (scripts/dev/lily-bridge-scene.py).
 * Wind: light, 1.5 metres a second, from the left: clouds, willows and ripples go with it. */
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
  vec2 to = at + lean(at, far, .0020);
  float w = wet(at);
  if (w > 0.) {
    vec2 by = waves(at, far, .0062) * smoothstep(90., 6., far) * (.35 + 1.1 * breath(at, far));
    by += rings(onWater(look(at), 0.), vec4(-2., 5., 3., 11.), 9., .0060);
    // never reach onto a stalk or the far bank
    to += by * w * wet(at + by) * wet(at + by * 2.);
  }
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float w = wet(at);
  light = mix(light, mix(vec3(.012, .019, .030), vec3(.42, .46, .50), uLight), w * breath(at, far) * .07);
  // so much green is strong already: the camera's full colours would make them a postcard
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.55, .62, uLight));
  return airlight(light, dir, min(far, 400.), 20000., mix(vec3(.008, .010, .014), vec3(.50, .54, .58), uLight));
}
`;

export const load = loadPlate("lily-bridge", { shader, drift: [0.035, 0.035, 0.015] });
