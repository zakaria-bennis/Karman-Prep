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
  float gust = noise(vec2(uTime * .030 + at.x * .4, uTime * .009)) - .5; // with the clouds, to the left
  vec2 sway = grass * vec2(gust * .0046 + sin(uTime * 1.7 + at.x * 90. + gust * 8.) * .00075, 0.);
  // the mirror: slow long swells of it everywhere, short ripples under each breath of wind
  vec2 on = onWater(at);
  float down = smoothstep(.54, .95, at.y);
  float a = noise(on / vec2(41., 15.) + vec2(uTime * .0100, uTime * .0150)), b = noise(on / vec2(23., 9.) - vec2(uTime * .0130, uTime * .0110));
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
  // the clouds that sail over the mountain sail in the mirror too, wherever it is the sky that is mirrored
  vec2 over = onPicture(vec3(dir.xy, -dir.z));
  if (water > 0. && over.y > .01) {
    float open_ = 0.; // fades in below the mirrored skyline, or its edge would lie on the water as a line
    for (int i = 0; i < 12; i++) {
      float turn = float(i) * 2.39996, reach = sqrt((float(i) + .5) / 12.);
      open_ += skyAt(over + vec2(cos(turn), sin(turn) * 1.6) * reach * .05) / 12.;
    }
    open_ = smoothstep(.35, 1., open_) * smoothstep(.01, .06, over.y) * step(.99, skyAt(over));
    vec3 a = texture(uDay, over).rgb, b = max(texture(uNight, over).rgb, .04), is = a;
#ifdef CLOUDS_BY_DAY
    is = clouds(uCloudsDay, uSkyDay, uStripDay, a, over);
#endif
    vec3 veil = stars(b, over);
    float day = dot(is * is, vec3(.3, .5, .2)) / max(dot(a * a, vec3(.3, .5, .2)), .01), night = dot(veil * veil, vec3(.3, .5, .2)) / dot(b * b, vec3(.3, .5, .2));
    light *= mix(1., clamp(mix(night, day, uLight), .6, 1.6), water * open_ * .8);
  }
  light *= 1. + water * breath(on) * (noise(on / vec2(13., 4.) + vec2(uTime * .026, uTime * .036)) - .5) * mix(.55, .34, uLight);
  return airlight(light, dir, min(far, 9000.), mix(150000., 150000., uLight), mix(vec3(.014, .022, .034), vec3(.40, .52, .60), uLight));
}
`;

export const load = loadPlate("black-sand", { shader, drift: [0.1, 0.09, 0.03] });
