/* A thin fall coming over a mossy cliff into a clear green pool (scripts/dev/waterfall-pool-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";

const shader = /* glsl */ `
#define CURRENT .6
#define REACH .020
#define BED .3
${STREAM}
vec2 stir(vec2 at, float far) {
  vec2 to = at + wind(at, far, .0011);
  float w = wet(at);
  if (w > 0.) to += waves(at, far, .0046) * w * (1. - white(at)) * wet(at + vec2(0., .006)) * wet(at - vec2(0., .006));
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = carried(light, at, 1.3);
  float beam = noise(vec2(at.x * 1.7 - at.y * .9 + uTime * .0016, uTime * .0023)) - .5;
  light *= 1. + beam * mix(.52, .22, uLight) * smoothstep(5., 16., far);
  return light;
}
`;

export const load = loadPlate("waterfall-pool", { shader, drift: [0.05, 0.05, 0.025] });
