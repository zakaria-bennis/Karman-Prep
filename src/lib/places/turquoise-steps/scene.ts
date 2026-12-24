/* The turquoise steps (scripts/dev/turquoise-steps-scene.py). The wind is light, 2 m/s, and goes to the left, as the
 * clouds do: leaves tremble, small waves run over the lowest lake and mirror the falls (MIRROR). The falls drop as water
 * does: turquoise-steps-mask.py says for every place in them how long the water has been falling there, and what leaves
 * the lip is seen again lower down exactly so much later. */
import { MIRROR, SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  "#define WIND vec2(-1.9, -.5)\n" +
  SHADE +
  MIRROR +
  /* glsl */ `
float wet(vec2 at) { return smoothstep(.62, .95, mask(at)); }
// the lowest lake lies at 0, more than 20 degrees of it below the horizon; the next one is 7 m up and behind the dam
float lowest(vec3 dir, float far) { return step(dir.z * far, -uEye + 2.2) * step(far, 75.); }
vec2 stir(vec2 at, float far) {
  if (wet(at) > 0.) {
    // the bed is seen through the waves: they bend it a little to and fro
    vec3 dir = look(at);
    if (lowest(dir, far) < .5) return at;
    vec2 p = dir.xy * uEye / max(-dir.z, .02);
    vec3 l = leaning(p, .02 * far / 20., breeze(p));
    vec2 s = l.xy * vec2(.030, .022) / (1. + far * .03) * wet(at);
    return at + s * wet(at + s);
  }
  float leaf = smoothstep(.08, .36, mask(at));
  float gust = noise(vec2(uTime * .021 + at.x * .3, uTime * .006 + at.y * .2)) - .4;
  float own = noise(at * 3.) * 18.;
  return at + leaf / (1. + far * .02) * vec2(gust * -.0060 + sin(uTime * 4.3 + own) * .0011, sin(uTime * 5.9 + own * 1.7) * .0007);
}
// falling water at a place of the picture that left the lip at the second left: streaks and torn lots
float streaks(float x, float left, float since) {
  float lot = noise(vec2(x / 11., left / 3.1)) * .55 + noise(vec2(x / 5. + .4, left / 1.7)) * .45;
  float thread = noise(vec2(x / 2.3 + .1, left / .74)) * .6 + noise(vec2(x / 1.1 + .7, left / .41)) * .4;
  return (lot - .5) * 1.3 + (thread - .5) * mix(1.1, 2.0, since);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 5000.) return light;
  light = mix(vec3(dot(light, vec3(.25, .6, .15))), dappled(lifted(light, .55), .55), mix(.80, .60, uLight));
  vec2 maps = texture(uNoise, clamp(at, .002, .998)).gb;
  float fall = smoothstep(.06, .5, maps.y), since = maps.x * 2.;
  if (fall > 0.) light *= 1. + fall * clamp(streaks(at.x * (far < 75. ? 13. : 24.), uTime - since, min(since, 1.)), -.62, .85);
  float w = wet(at);
  if (w > 0. && lowest(dir, far) > .5) {
    vec2 p = dir.xy * uEye / max(-dir.z, .02);
    // the sun's net on the shallow bed
    float a = noise(p / 7.3 + vec2(-uTime * .034, uTime * .012)), b = noise(p.yx / 9.1 + vec2(uTime * .026, -uTime * .021));
    float shallow = 1. - smoothstep(16., 30., p.y);
    light *= 1. + w * uLight * shallow * (exp(-abs(a - b) * 16.) - .35) * .34;
    // where the falls strike, the lake is never quiet: white water comes and goes, small waves run out from the dam's foot
    float foot = exp(-max(41. - p.y - p.x * .36, 0.) / 4.);
    light *= 1. + w * foot * (noise(vec2(p.x / 9. + uTime * .05, p.y / 5. + uTime * .16)) + noise(vec2(p.x / 4., p.y / 2.6 + uTime * .23)) - 1.) * .8;
    light = mix(light, mirror(dir, light), w);
  }
  // spray hangs before the dams and goes with the wind; it thickens toward them, with no edge of its own
  float upper = smoothstep(66., 84., far), away = mix(smoothstep(30., 45., far), smoothstep(88., 106., far), upper);
  vec3 q = vec3(0., 0., uEye) + dir * min(far, 125.);
  float body = noise(vec2(q.x / 34. + uTime * .055, q.z / 20. - uTime * .012)) * .65 + noise(vec2(q.x / 15. + uTime * .11, q.z / 11.)) * .35;
  float mist = smoothstep(.30, .80, body) * exp(-abs(q.z - 7. * upper - .4) / 1.4) * away * (1. - smoothstep(112., 125., far)) * .15;
  vec3 air = mix(vec3(.105, .130, .118), vec3(.78, .84, .82), uLight);
  light = mix(light, air, clamp(mist, 0., .6));
  return mix(light, air * .8, (1. - exp(-min(far, 700.) / 2600.)) * .8 + .022 * uLight * (1. - w));
}
`;

export const load = loadPlate("turquoise-steps", { shader, drift: [0.2, 0.2, 0.1] });
