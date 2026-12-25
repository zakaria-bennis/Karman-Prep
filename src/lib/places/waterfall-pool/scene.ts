/* A thin fall coming over a mossy cliff into a clear green pool (scripts/dev/waterfall-pool-scene.py).
 * Wind: light, 1.5 metres a second, from the left; it takes the spray and stirs the ferns. */
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";
import { ALIVE } from "@/lib/places/streamsAlive";

const shader = /* glsl */ `
#define CURRENT .6
#define REACH .020
#define BED .3
${STREAM}
${ALIVE}
vec2 stir(vec2 at, float far) {
  vec2 to = at + lean(at, far, .0014);
  float w = wet(at);
  if (w > 0.) to += waves(at, far, .0046) * w * (1. - white(at)) * wet(at + vec2(0., .006)) * wet(at - vec2(0., .006));
  if (w > 0.) to += fallen(onWater(look(at), 0.), vec2(1.2, 13.9), .0018) * w * (1. - white(at));
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = carried(light, at, 1.3);
  float beam = noise(vec2(at.x * 1.7 - at.y * .9 + uTime * .0016, uTime * .0023)) - .5;
  light *= 1. + beam * mix(.52, .22, uLight) * smoothstep(5., 16., far);
  // wet rock in the shade is gray: the camera's full colours would paint it blue. The moss and the pool keep theirs
  float gray = dot(light, vec3(.2126, .7152, .0722)), cool = smoothstep(-.10, .12, (light.b - light.g) / (gray + .004));
  light = mix(vec3(gray), light, mix(mix(.90, .68, cool), mix(.80, .42, cool), uLight));
  light = spray(light, at, vec2(.592, .820), .22, mix(vec3(.022, .028, .036), vec3(.40, .45, .46), uLight));
  return light;
}
`;

export const load = loadPlate("waterfall-pool", { shader, drift: [0.05, 0.05, 0.025] });
