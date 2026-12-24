/* A tall thin fall into a green pool, seen from under huge wet leaves (scripts/dev/jungle-fall-scene.py).
 * Wind: light, 1.5 metres a second, from the left; it takes the spray and stirs the leaves. */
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
  vec2 to = at + lean(at, far, .0015);
  float w = wet(at);
  if (w > 0.) {
    vec2 by = waves(at, far, .0040) * smoothstep(90., 6., far) * (.35 + 1.1 * breath(at, far));
    by += fallen(onWater(look(at), 0.), vec2(-1.6, 17.), .0021);
    // never reach onto a stalk or the far bank
    to += by * w * wet(at + by) * wet(at + by * 2.);
  }
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float w = wet(at);
  light = mix(light, mix(vec3(.012, .019, .030), vec3(.42, .46, .50), uLight), w * breath(at, far) * .04);
  // wet rock in the shade is gray: the camera's full colours would paint it blue. The leaves keep theirs, the pool most
  float gray = dot(light, vec3(.2126, .7152, .0722)), cool = smoothstep(-.10, .12, (light.b - light.g) / (gray + .004));
  light = mix(vec3(gray), light, mix(mix(.85, .65, cool), mix(.76 - .24 * w, .42, cool), uLight));
  light = spray(light, at, vec2(.424, .800), .30, mix(vec3(.020, .026, .034), vec3(.42, .47, .47), uLight));
  light = fireflies(light, at, vec4(.08, .52, .92, .84));
  return airlight(light, dir, min(far, 400.), 9000., mix(vec3(.008, .010, .014), vec3(.50, .54, .58), uLight));
}
`;

export const load = loadPlate("jungle-fall", { shader, drift: [0.035, 0.035, 0.015] });
