/* Still water between walls of tall reeds, with the evening sky lying in it (scripts/dev/reed-pond-scene.py).
 * Wind: light, 1.5 metres a second, from the left: clouds, reeds and ripples go with it. */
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
  vec2 to = at + lean(at, far, .0018);
  float w = wet(at);
  if (w > 0.) {
    vec2 by = waves(at, far, .0062) * smoothstep(90., 6., far) * (.35 + 1.1 * breath(at, far));
    by += rings(onWater(look(at), 0.), vec4(-2., 5., 3., 15.), 9., .0060);
    // never reach onto a stalk or the far bank
    to += by * w * wet(at + by) * wet(at + by * 2.);
  }
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float w = wet(at);
  light = mix(light, mix(vec3(.012, .019, .030), vec3(.42, .46, .50), uLight), w * breath(at, far) * .07);
  // gold reeds in low sun are strong already: the camera's full colours would make them a postcard
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.85, .62, uLight));
  light = airlight(light, dir, min(far, 400.), 9000., mix(vec3(.010, .013, .018), vec3(.62, .58, .52), uLight));
  // a little evening mist lying low on the water, at one distance so that nothing behind it shows in its shape
  // the smoothed distance, so it wraps the thin stalks instead of breaking them into specks
  float deep = min(mix(far, soft(at), .75), 70.);
  float height = uEye + dir.z * min(far, 60.);
  float slow = noise(vec2(at.x * .9 - uTime * .0014, .3 + height * .012));
  float torn = noise(vec2(at.x * 3.1 - uTime * .0037, .7 + height * .085 - uTime * .0022));
  float top = .35 + 3.2 * slow * slow;
  float mist = smoothstep(9., 62., deep) * smoothstep(.22, .85, slow * .55 + torn * .45)
    * exp(-max(height, 0.) / top) * .09;
  return mix(light, mix(vec3(.022, .026, .031), vec3(.80, .72, .62), uLight), mist);
}
`;

export const load = loadPlate("reed-pond", { shader, drift: [0.035, 0.035, 0.015] });
