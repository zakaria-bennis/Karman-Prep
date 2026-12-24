/* Clear snow water between pale granite boulders, below Cathedral Peak in California
 * (scripts/dev/boulder-creek-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";

const shader = /* glsl */ `
#define CURRENT .6
#define REACH .024
#define BED .1
${STREAM}
${SHADE}
vec2 stir(vec2 at, float far) {
  vec2 to = at + wind(at, far, .0012);
  // the clouds drift, slowly there and back
  float open = smoothstep(.965, .998, texture(uDepth, at).g);
  to.x += open * sin(uTime * .0071) * .007;
  float w = wet(at);
  if (w > 0.) to += waves(at, far, .0024) * w * (1. - white(at)) * wet(at + vec2(0., .004));
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the pines' shade opens a little by day, so words on the glass over it read
  light = lifted(carried(light, at, 1.2), .6);
  // the shadow of a cloud passing over the mountain
  float slope = smoothstep(300., 900., far) * (1. - step(50000., far));
  float shade = smoothstep(.45, .8, noise(vec2(at.x * .55 - uTime * .0013, at.y * .4 + log(far) * .1)));
  light *= 1. - .30 * shade * slope * uLight;
  // the camera's full colours would turn this water to paint
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.85, .58, uLight));
  return airlight(light, dir, far > 50000. ? 0. : far, 60000., mix(vec3(.010, .014, .020), vec3(.38, .48, .62), uLight));
}
`;

export const load = loadPlate("boulder-creek", { shader, drift: [0.07, 0.07, 0.035] });
