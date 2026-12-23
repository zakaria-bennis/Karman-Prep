/* Black sand and still water under Vestrahorn, in Iceland (scripts/dev/black-sand-scene.py). Here are the breaths of
 * wind that cross the mirror, the sway of the dune grass, and the shadows of clouds that climb the mountain. */
import { STARS } from "@/lib/places/coasts";
import { loadPlate } from "@/lib/places/plate";

const shader =
  STARS +
  /* glsl */ `
/** Where a breath of wind touches the water: 0 where it lies still. */
float breath(vec2 on) {
  return smoothstep(.46, .72, noise(on / vec2(310., 120.) + vec2(uTime * .0021, -uTime * .0034)));
}
vec2 onWater(vec2 at) {
  vec3 to = look(at);
  return to.xy / max(-to.z, .002) * uEye;
}
vec2 stir(vec2 at, float far) {
  float water = mask(at);
  // the dune grass, at both sides: gusts cross it, and it is the tips that move
  float grass = (1. - water) * smoothstep(90., 30., far) * smoothstep(.20, .30, abs(at.x - .5)) * smoothstep(.505, .53, at.y) * smoothstep(.80, .68, at.y);
  float gust = noise(vec2(uTime * .019 - at.x * .4, uTime * .006)) - .5;
  vec2 sway = grass * vec2(gust * .0030 + sin(uTime * 1.4 + at.x * 90. + gust * 8.) * .00040, 0.);
  // the mirror: slow long swells of it everywhere, short ripples under each breath of wind
  vec2 on = onWater(at);
  float down = smoothstep(.54, .95, at.y);
  float a = noise(on / vec2(41., 15.) + vec2(uTime * .0060, uTime * .0094)), b = noise(on / vec2(23., 9.) - vec2(uTime * .0083, uTime * .0071));
  float c = noise(on / vec2(9., 3.4) + vec2(uTime * .016, uTime * .023)) - .5;
  float up = (a + b - 1.) * .0070 * down + c * .0042 * down * breath(on);
  return at + sway + water * vec2((a - b) * .0012 * down, up);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float night = 1. - uLight, water = mask(at);
  if (far > 58000.) return light + stars(dir) * night * 1.1;
  // the shadows of clouds climb the mountain; what they do there the water shows too
  float off = min(far, 9000.);
  vec2 ground = dir.xy * off / 2600. + vec2(uTime * .00085, uTime * .00030);
  float shade = smoothstep(.42, .66, noise(ground)) * smoothstep(500., 1100., off) * (1. - water);
  light *= 1. - .30 * shade * mix(.5, 1., uLight);
  vec2 on = onWater(at);
  light *= 1. + water * breath(on) * (noise(on / vec2(13., 4.) + vec2(uTime * .013, uTime * .018)) - .5) * .35;
  // a thin mist lies along the mountain's foot and never quite settles
  float drift = noise(vec2(at.x * .9 + uTime * .0016, .3 + uTime * .0006));
  float low = exp(-max(dir.z * off + uEye, 0.) / 38.) * smoothstep(500., 1700., off) * (1. - water);
  float haze = clamp(1. - exp(-off * .000018) + low * smoothstep(.30, .75, drift) * .28, 0., 1.);
  return mix(light, mix(vec3(.030, .044, .074), vec3(.40, .46, .54), uLight), haze);
}
`;

export const load = loadPlate("black-sand", { shader, drift: [0.1, 0.09, 0.03] });
