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
  return smoothstep(.45, .75, noise(vec2((at.x - .5) * .7 - DOWNWIND * uTime * .0024, log(far) * .24 + uTime * .0011)));
}
/** What six candles in paper lanterns do: they shine through the paper, light the wood and the leaves about them, stand in
 *  a warm halo in the damp air, and are never quite still. */
vec3 lanterns(vec3 light, vec2 at) {
  if (uLight >= 1.) return light;
  // where each hangs in the picture, half its width there, and how light its paper is by day
  vec4 hung[6] = vec4[6](vec4(.2260, .4500, .0122, .47), vec4(.3281, .3981, .0112, .45), vec4(.4258, .3706, .0112, .83), vec4(.6178, .3728, .0128, .62), vec4(.7178, .4031, .0134, .54), vec4(.8088, .4462, .0122, .50));
  vec3 own = light, warm = vec3(1., .42, .11);
  float round_ = 0.;
  vec4 body = vec4(0.);
  for (int i = 0; i < 6; i++) {
    float f = float(i);
    float flame = .86 + .34 * (noise(vec2(uTime * .034, .13 + f * .21)) - .5) + .16 * (noise(vec2(uTime * .15, .41 + f * .17)) - .5);
    vec2 d = (at - hung[i].xy) * vec2(uPlate.x / uPlate.y, 1.);
    float r = length(d);
    round_ += flame * (.060 * exp(-r / .018) + .012 * exp(-r / .085));
    // its light on what stands near, in the colour of that thing itself
    own += min(light, .12) * vec3(1., .50, .16) * flame * (7. * exp(-r / .030) + 1.6 * exp(-r / .11));
    // the wood, the leaves and the lanterns themselves brighten and dim with it
    own += light * (flame - .86) * 1.5 * exp(-r * r / .0022);
    // paper, not a hole of white: ribs from the day's picture, brightest low round the flame, darker toward its edge
    vec2 e = d / (hung[i].z * vec2(1., 1.13));
    float paper = dot(texture(uDay, at).rgb, vec3(.4, .5, .1)) / hung[i].w;
    float shine = (.50 + .95 * exp(-dot(e - vec2(0., .25), e - vec2(0., .25)) * 1.3)) * mix(1., paper, .55) * flame;
    body = mix(body, vec4(vec3(1., .56, .20) * 3.2 * shine, 1.), smoothstep(1.4, 1.1, length(e)) * smoothstep(.15, .7, light.r));
    // and so does its light on the water, straight below
    float below = smoothstep(.55, .62, at.y) * exp(-pow(d.x / .035, 2.));
    own += light * (flame - .86) * 1.2 * below * smoothstep(.05, .3, light.r - light.b);
    // a mirror gives back less than the lamp, and in the same yellow
    own *= mix(vec3(1.), vec3(.62, .44, .20), below * smoothstep(.12, .4, light.r - light.b));
  }
  return mix(mix(own + warm * round_, body.rgb, body.a), light, uLight);
}
vec2 straight; // where we look, before the wind and the water bend it
vec2 stir(vec2 at, float far) {
  straight = at;
  vec2 sway = lean(at, far, .0020);
  // a leaf never borrows from the lantern or the rail beside it
  vec2 to = at + sway * smoothstep(.1, .6, min(leafy(at + sway), leafy(at + sway * .5)));
  float w = wet(at);
  if (w > 0.) {
    vec2 p = onWater(look(at), 0.);
    // seen this flat, a ripple moves the mirror up and down and hardly sideways: by the sine of the angle we look down at
    float flat_ = min(uEye / far, 1.);
    // and close to us it bends the mirror gently: bent further than a wave is long, it would curl like marble
    float bent = .0042 * smoothstep(1., 10., far);
    vec2 by = mirrored(at, ripples(p, far) * vec2(flat_, 1.) * bent * (.35 + 1.1 * breath(at, far)));
    by += rings(p, vec4(-2., 5., 3., 11.), 9., .0020);
    // never reach onto a stalk or the far bank
    to += by * w * wet(at + by);
  }
  return to;
}
// so much green is strong already: the camera's full colours would make them a postcard
vec3 quiet(vec3 light) { return mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.64, .62, uLight)); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float w = wet(at);
  light = mix(light, mix(vec3(.012, .019, .030), vec3(.42, .46, .50), uLight), w * breath(at, far) * .07);
  // a wave that leans toward us shows more of the pond, one that leans away more of the sky
  if (w > 0.) light *= 1. + clamp(ripples(onWater(dir, 0.), far).y * .13, -.25, .25) * w;
  light = quiet(light);
  light *= mix(1.9, 1., uLight); // dusk as the eye finds it once it is used to the dark
  light = lanterns(light, at);
  return airlight(light, dir, min(far, 400.), 20000., mix(vec3(.008, .010, .014), vec3(.50, .54, .58), uLight));
}
/** The willow strands before the bridge: they sway, and the wood behind them stays as it is. */
vec3 lit(vec3 light, vec2 at, vec3 dir, float far) {
  vec4 leaves_ = front(straight + swayed(straight, 10.) * .0020);
  vec3 own = quiet(leaves_.rgb) * mix(1.9, 1., uLight);
  return mix(light, own, leaves_.a);
}
`;

export const load = loadPlate("lily-bridge", { shader, drift: [0.035, 0.035, 0.015] });
