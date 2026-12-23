/* A thin fall coming over a mossy cliff into a clear green pool (scripts/dev/waterfall-pool-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";

const shader = /* glsl */ `
#define CURRENT .6
#define REACH .040
#define BED .3
${STREAM}
${SHADE}
vec2 stir(vec2 at, float far) {
  vec2 to = at + wind(at, far, .0011);
  float w = wet(at);
  if (w > 0.) to += waves(at, far, .0046) * w * (1. - white(at)) * wet(at + vec2(0., .006)) * wet(at - vec2(0., .006));
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the cliff's shade opens a little by day, so words on the glass over it read
  light = lifted(carried(light, at, 1.3), .75);
  // the fall itself: bright and thin places running down it, faster than the picture could carry them
  float fall = white(at) * smoothstep(.815, .79, at.y);
  float run = noise(vec2(at.x * 7.3, at.y * .85 - fract(uTime * .37))) + noise(vec2(at.x * 17.1, at.y * 1.6 - fract(uTime * .61))) - 1.;
  light *= 1. + fall * clamp(run * 1.5, -.45, .6);
  // spray hanging at the foot of the fall, always rising and thinning out
  vec2 foot = onPicture(vec3(1.2, 13.9, .5 - uEye));
  vec2 p = (at - foot) * vec2(1., uPlate.y / uPlate.x);
  float puff = noise(p * 1.9 + vec2(uTime * .0021, uTime * .0105)) * .6 + noise(p * 4.3 + vec2(-uTime * .0040, uTime * .0190)) * .4;
  float spray = exp(-dot(p * vec2(1., 1.15), p * vec2(1., 1.15)) / .0085) * smoothstep(.22, .80, puff) * smoothstep(6., 12., far);
  // and where it strikes the water, white and never still
  float bump = noise(vec2(at.x * 11. + uTime * .05, uTime * .21)) * .6 + noise(vec2(at.x * 27. - uTime * .09, uTime * .47)) * .4;
  float side = (p.x + .024) * (p.x + .024) / .0040, h = .030 - p.y;
  float across = exp(-side * side);
  float high = smoothstep(-.005, .003, h) * (1. - smoothstep(.002, .014 + .050 * bump, h));
  float churn = noise(p * vec2(19., 26.) + vec2(uTime * .11, uTime * .34)) * .55 + noise(p * vec2(43., 51.) - vec2(uTime * .17, -uTime * .52)) * .45;
  spray = max(spray, across * high * smoothstep(.18, .92, churn) * 1.2);
  float beam = noise(vec2(at.x * 1.7 - at.y * .9 + uTime * .0016, uTime * .0023)) - .5;
  light *= 1. + beam * .22 * smoothstep(7., 16., far);
  return mix(light, mix(vec3(.050, .055, .062), vec3(1.0, 1.05, 1.02), uLight), spray * .62);
}
`;

export const load = loadPlate("waterfall-pool", { shader, drift: [0.05, 0.05, 0.025] });
