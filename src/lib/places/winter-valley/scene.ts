/* High over Yosemite Valley after snow, with cloud drifting along its walls (scripts/dev/winter-valley-scene.py). */
import { eveningOf, lastSun } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";
import { CLOUD_SHADOW, SKYLINE, SNOWFALL } from "@/lib/places/winter";

const shader =
  SKYLINE +
  SNOWFALL +
  CLOUD_SHADOW +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  float near = smoothstep(190., 40., far) * smoothstep(1., .6, at.y);
  float gust = noise(vec2(uTime * .009, uTime * .003) + at * .1) - .5;
  return at + near * vec2(gust * .0024 + sin(uTime * 1.1 + at.x * 46.) * .0002, 0.);
}
// Long rags of cloud that slide along in front of the cliffs: a sheet of them standing at one distance, before all that is
// farther. Laid on the cliffs themselves they broke off at every edge.
float rags(vec3 dir, float far, float d, float seed) {
  float there = smoothstep(d * .84, d * 1.03, far);
  if (there <= 0.) return 0.;
  vec2 p = vec2(dir.x / dir.y * d - DOWNWIND * 4. * uTime, uEye + dir.z / dir.y * d); // four metres a second
  float bend = noise(vec2(p.x / 9000. + seed, uTime * .0006)) - .5;
  float high = exp(-pow((p.y + 120. - 420. * bend) / 90., 2.)) + .6 * exp(-pow((p.y - 170. + 520. * bend) / 55., 2.));
  float torn = noise(vec2(p.x / 4300. + seed, p.y / 1500. + bend + uTime * .0008)) * .52
             + noise(vec2(p.x / 1500., p.y / 520. + seed + uTime * .0016)) * .30
             + noise(vec2(p.x / 560. + seed, p.y / 210. - uTime * .0022)) * .18;
  return there * clamp(high, 0., 1.) * smoothstep(.40, .74, torn);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) light = snowsky(light, dir, mix(.25, .34, uLight));
  far = solid(at, far);
  light *= 1. - mix(.22, .34, uLight) * shaded(dir, far, vec2(9., 3.));
<<<<<<< HEAD
  // (it moves three metres a second, as slow clouds do.) Far down the valley, cloud on its floor and in long rags along the walls; the woods before us are clear
=======
  // far down the valley, cloud on its floor and in long rags along the walls, going three metres a second as slow
  // clouds do; the woods before us are clear
>>>>>>> 313e0e9fcd2d6503ac433474490906fe736785f8
  // by the distances around a point, or it would end at every twig in specks
  float to = far;
  if (far < 50000.) {
    to = 0.;
    for (int i = 0; i < 5; i++) {
      float turn = float(i) * 2.3999 + 6.28 * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      to += log(solid(at + vec2(cos(turn), sin(turn) * 1.6) * .0022 * sqrt((float(i) + .5) / 5.), 14000.)) / 5.;
    }
    to = exp(to);
  }
  float through = 1., mist = 0., a = 260.;
  for (int i = 0; i < 26; i++) {
    float b = min(a * 1.17, to);
    if (b <= a) break;
    float mid = (a + b) * .5;
    vec2 ground = dir.xy * mid / 12500.;
    float v = (noise(ground - vec2(uTime * .00026, uTime * .00009)) - .5) * 3.4
            + (noise(ground * 3.7 - vec2(uTime * .00100, uTime * .00033)) - .5) * 2.;
    float low = under(uEye + dir.z * a, uEye + dir.z * b, -205. + 78. * v, 34.);
    float air = .000017 * exp(-max(uEye + dir.z * mid + 300., 0.) / 1500.);
    float hidden = 1. - exp(-(clamp(-.02 + .75 * v, .0, 1.8) * .0038 * smoothstep(1500., 3400., mid) * low + air * .5) * (b - a));
    mist += through * hidden;
    through *= 1. - hidden;
    a *= 1.17;
  }
  // and the rags, one sheet before the far valley, one before the great cliff
  if (far < 50000.) {
    float rag = .55 * rags(dir, to, 6800., .37);
    mist += through * rag;
    through *= 1. - rag;
    rag = .62 * rags(dir, to, 3900., .0);
    mist += (1. - mist) * rag;
    through *= 1. - rag;
  }
  float sun = exp(-pow(dir.x / dir.y / uHalf - 1.2, 2.) / 1.1);
  vec3 day = mix(vec3(.64, .69, .77), vec3(.96, .92, .86), sun);
  vec3 night = mix(vec3(.040, .054, .076), vec3(.072, .092, .120), sun * .5);
  light = light * through + mix(night, day, uLight) * mist;
  // a little snow comes down, by day only the lightest
  return mix(light, SNOW_LIGHT, snowfall(dir, far, mix(.75, .62, uLight)) * mix(1., .85, uLight));
}
`;

// the sun has set behind us: rose over the valley's end, and the last of it on the great cliff
const EVENING =
  lastSun(60, 520) +
  eveningOf({
    band: [0.17, 0.088, 0.088],
    above: [0.03, 0.043, 0.08],
    at: 0.11,
    thick: 0.075,
    high: 0.6,
    side: 0.12,
    land: [0.5, 0.62, 0.9],
    own: 0.5,
    snow: [0.018, 0.014, 0.022],
  });

export const load = loadPlate("winter-valley", {
  shader: shader + EVENING,
  drift: [0.9, 0.8, 0.4],
});
