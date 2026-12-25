/* A small old bridge over a pond full of water lilies, between weeping willows (scripts/dev/lily-bridge-scene.py).
 * Wind: light, 1.5 metres a second, from the right: clouds, willows and ripples go with it. */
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
/** What six candles in paper lanterns do: a warm halo in the damp air, and a flame that is never quite still. */
vec3 lanterns(vec3 light, vec2 at) {
  if (uLight >= 1.) return light;
  vec2 hung[6] = vec2[6](vec2(.2010, .4458), vec2(.3125, .3892), vec2(.4193, .3600), vec2(.6281, .3617), vec2(.7365, .3950), vec2(.8354, .4417));
  vec3 own = light, warm = vec3(1., .42, .11);
  float round_ = 0.;
  for (int i = 0; i < 6; i++) {
    float f = float(i);
    float flame = .86 + .34 * (noise(vec2(uTime * .034, .13 + f * .21)) - .5) + .16 * (noise(vec2(uTime * .15, .41 + f * .17)) - .5);
    vec2 d = (at - hung[i]) * vec2(uPlate.x / uPlate.y, 1.);
    float r = length(d);
    round_ += flame * (.060 * exp(-r / .018) + .012 * exp(-r / .085));
    // the wood, the leaves and the lanterns themselves brighten and dim with it
    own += light * (flame - .86) * 1.5 * exp(-r * r / .0022);
    // and so does its light on the water, straight below
    float below = smoothstep(.55, .62, at.y) * exp(-pow(d.x / .035, 2.));
    own += light * (flame - .86) * 1.2 * below * smoothstep(.05, .3, light.r - light.b);
  }
  return mix(own + warm * round_, light, uLight);
}
vec2 stir(vec2 at, float far) {
  vec2 to = at + lean(at, far, .0020);
  float w = wet(at);
  if (w > 0.) {
    vec2 p = onWater(look(at), 0.);
    vec2 by = mirrored(at, ripples(p, far) * .0045 * (.35 + 1.1 * breath(at, far)));
    by += rings(p, vec4(-2., 5., 3., 11.), 9., .0060);
    // never reach onto a stalk or the far bank
    to += by * w * wet(at + by);
  }
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float w = wet(at);
  light = mix(light, mix(vec3(.012, .019, .030), vec3(.42, .46, .50), uLight), w * breath(at, far) * .07);
  // a wave that leans toward us shows more of the pond, one that leans away more of the sky
  if (w > 0.) light *= 1. + clamp(ripples(onWater(dir, 0.), far).y * .07, -.25, .25) * w;
  // so much green is strong already: the camera's full colours would make them a postcard
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.80, .62, uLight));
  light = lanterns(light, at);
  return airlight(light, dir, min(far, 400.), 20000., mix(vec3(.008, .010, .014), vec3(.50, .54, .58), uLight));
}
`;

export const load = loadPlate("lily-bridge", { shader, drift: [0.035, 0.035, 0.015] });
