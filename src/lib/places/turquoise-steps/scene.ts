/* The turquoise steps (scripts/dev/turquoise-steps-scene.py). The wind is light, 2 m/s, from the left: leaves tremble,
 * the lakes have ripples in patches. The falls drop as water does: turquoise-steps-mask.py says for every place in them
 * how long the water has been falling there, and what leaves the lip is seen again lower down exactly so much later. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
float wet(vec2 at) { return smoothstep(.62, .95, mask(at)); }
float rest() { return smoothstep(0., 6., uTime); }
/** Which lake: the lowest lies at 0, the next 7 m up. */
vec2 lake(vec3 dir, float far) { return dir.xy * far; }
vec2 stir(vec2 at, float far) {
  float w = wet(at);
  if (w > 0.) {
    vec2 p = lake(look(at), far);
    float a = noise(p / vec2(13., 7.) + vec2(-uTime * .040, uTime * .011)), b = noise(p / vec2(9., 5.) + vec2(.3 - uTime * .062, -uTime * .017));
    vec2 s = vec2((a - b) * .0009, (a + b - 1.) * .0014) * w * rest() / (1. + far * .02);
    return at + s * wet(at + s);
  }
  float leaf = smoothstep(.08, .36, mask(at));
  float gust = noise(vec2(uTime * .021 - at.x * .3, uTime * .006 + at.y * .2)) - .4;
  return at + leaf / (1. + far * .03) * vec2(gust * .0070 + sin(uTime * 5.2 + at.x * 83. + at.y * 47.) * .0006 * smoothstep(.0, .3, gust), 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 5000.) return light;
  light = lifted(light, .5);
  vec2 maps = texture(uNoise, clamp(at, .002, .998)).gb;
  float fall = smoothstep(.06, .5, maps.y), left = uTime - maps.x * 2.;
  if (fall > 0.) {
    // the lip lets go now more, now less; each lot falls on its own, faster and faster, and tears
    float x = at.x * 62. * far / 50.;
    float lot = noise(vec2(x / 5.3, left / 2.3)) * .6 + noise(vec2(x / 3.1 + .4, left / 1.5)) * .4;
    light *= 1. + fall * rest() * (lot - .5) * mix(1.1, 1.9, maps.x);
  }
  float w = wet(at);
  if (w > 0.) {
    vec2 p = lake(dir, far);
    // the sun's net on the shallow bed, and the breeze in patches farther out
    float a = noise(p / 7.3 + vec2(-uTime * .034, uTime * .012)), b = noise(p.yx / 9.1 + vec2(uTime * .026, -uTime * .021));
    float shallow = 1. - smoothstep(16., 34., p.y);
    float some = smoothstep(.35, .7, noise(p / 31. + vec2(-uTime * .008, .4)));
    light *= 1. + w * rest() * uLight * shallow * some * (exp(-abs(a - b) * 14.) - .45) * .42;
    float breeze = noise(p / vec2(38., 17.) + vec2(-uTime * .052, .1)) * noise(p / vec2(23., 11.) + vec2(.5 - uTime * .086, uTime * .010)) * 4.;
    light *= 1. + w * rest() * (1. - shallow) * (breeze - 1.) * .20;
    // where the falls strike, the lake is never quiet: small waves run out from the dam's foot
    float foot = exp(-max(44. - p.y, 0.) / 5.) * step(p.y, 60.);
    light *= 1. + w * foot * rest() * (noise(vec2(p.x / 6., p.y / 4. + uTime * .30)) - .5) * .7;
  }
  // spray hangs before the dams and goes with the wind
  float mist = 0.;
  for (int i = 0; i < 2; i++) {
    float d = i == 0 ? 43. : 106., level = i == 0 ? 0. : 7.;
    if (far < d) continue;
    vec3 q = vec3(0., 0., uEye) + dir * d;
    float body = noise(vec2(q.x / 34. - uTime * .055, q.z / 20. - uTime * .012 + .3 * float(i))) * .65 + noise(vec2(q.x / 15. - uTime * .11, q.z / 11.)) * .35;
    mist += smoothstep(.36, .74, body) * exp(-abs(q.z - level - .6) / 1.5) * .34;
  }
  vec3 air = mix(vec3(.034, .046, .064), vec3(.78, .84, .82), uLight);
  light = mix(light, air, clamp(mist, 0., .6));
  return mix(light, air * .8, (1. - exp(-far / 2600.)) * .8);
}
`;

export const load = loadPlate("turquoise-steps", { shader, drift: [0.2, 0.2, 0.1] });
