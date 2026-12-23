/* Black sand and still water under Vestrahorn, in Iceland (scripts/dev/black-sand-scene.py). Here are the breaths of
 * wind that cross the mirror, the sway of the dune grass, and the shadows of clouds that climb the mountain. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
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
  if (far > 50000.) return light;
  float water = mask(at);
  // the shadows of clouds climb the mountain
  vec2 ground = dir.xy * min(far, 9000.) / 2600. + vec2(uTime * .00085, uTime * .00030);
  float shade = smoothstep(.42, .66, noise(ground)) * smoothstep(900., 1700., far) * (1. - water);
  light *= 1. - .34 * shade * mix(.6, 1., uLight);
  vec2 on = onWater(at);
  light *= 1. + water * breath(on) * (noise(on / vec2(13., 4.) + vec2(uTime * .013, uTime * .018)) - .5) * .30;
  return airlight(light, dir, min(far, 9000.), mix(150000., 150000., uLight), mix(vec3(.014, .022, .034), vec3(.40, .52, .60), uLight));
}
`;

export const load = loadPlate("black-sand", { shader, drift: [0.1, 0.09, 0.03] });
