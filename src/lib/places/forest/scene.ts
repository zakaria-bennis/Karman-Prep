/* Firs and pines on real mountains in Washington State, with morning or moonlit mist (scripts/dev/forest-scene.py). */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  float near = smoothstep(170., 40., far) * smoothstep(1., .55, at.y);
  float gust = noise(vec2(uTime * .013, uTime * .004) + at * .1) - .5;
  // the clouds go by far overhead, slower toward the horizon and still behind the ridges, so nothing tears
  float high = smoothstep(.30, .02, at.y) * smoothstep(0., .12, at.x) * smoothstep(1., .88, at.x);
  at.x += high * (sin(uTime * .0047) * .030 + sin(uTime * .0113 + 1.) * .008);
  return at + near * vec2(gust * .0042 + sin(uTime * 1.3 + at.x * 46.) * .00035,
                          sin(uTime * 1.1 + at.x * 60.) * .00025);
}
// sharp small stars, as the eye sees them: a few bright, most faint, fewer near the horizon and behind cloud
vec3 stars(vec3 dir) {
  dir = normalize(dir);
  vec2 p = vec2(atan(dir.x, dir.y), dir.z) * 62., cell = floor(p);
  float r = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
  vec2 off = .2 + .6 * vec2(fract(r * 57.31), fract(r * 131.7));
  float size = length(fwidth(p)) * .5, d = length(p - cell - off);
  float bright = pow(fract(r * 917.3), 4.) * 1.5 + .07;
  float shimmer = .86 + .14 * sin(mod(uTime * (.9 + r), 6.28318) + r * 80.);
  return mix(vec3(.80, .88, 1.), vec3(1., .92, .82), fract(r * 23.7)) * bright * shimmer * step(.76, r)
    * exp(-d * d / (size * size)) * smoothstep(.04, .26, dir.z);
}
// what lies behind a dot that a thin twig only partly covers
float beyond(vec2 at, float here) {
  for (int i = 0; i < 12; i++) {
    float turn = float(i) * 2.4, reach = 1.5 + float(i) * .55;
    here = max(here, texelFetch(uDepth, ivec2(at * uPlate + vec2(cos(turn), sin(turn)) * reach), 0).r);
  }
  return here;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the mask is how much of each dot a near tree covers: the mist lies behind that much of it
  float tree = mask(at);
  if (tree > .01 && tree < .99) far = NEAR * exp(beyond(at, texture(uDepth, at).r) * log(FAR / NEAR));
  float through = 1., mist = 0., a = 70.;
  for (int i = 0; i < 30; i++) {
    float b = min(a * 1.19, far);
    if (b <= a) break;
    float mid = (a + b) * .5;
    vec2 ground = dir.xy * mid / 7168.;
    float v = (noise(ground + vec2(uTime * .0011, 0.)) - .5) * 3.4
            + (noise(ground * 3.7 - vec2(uTime * .0021, uTime * .0007)) - .5) * 2.;
    float low = under(uEye + dir.z * a, uEye + dir.z * b, -165. + 44. * v, 20.);
    float air = .000055 * exp(-max(uEye + dir.z * mid + 300., 0.) / 900.);
    float hidden = 1. - exp(-(clamp(.5 + .5 * v, .1, 1.5) * .0021 * low + air) * (b - a));
    mist += through * hidden;
    through *= 1. - hidden;
    a = a * 1.19;
  }
  through = mix(through, 1., tree);
  mist *= 1. - tree;
  float sun = exp(-pow(dir.x / dir.y / uHalf + 1.1, 2.) / .9);
  vec3 day = mix(vec3(.40, .48, .60), vec3(1.23, .99, .72), sun);
  vec3 night = mix(vec3(.068, .096, .140), vec3(.185, .222, .272), sun * .8);
  if (far > 50000.) {
    vec3 sky = texture(uDay, at).rgb; // both lights have the same clouds
    light += stars(dir) * smoothstep(.95, .78, sky.r / sky.b) * (1. - tree) * (1. - uLight) * .5;
  }
  // by moonlight the eye loses what the moon does not reach
  else light = mix(light * clamp(pow(dot(light, vec3(.34)) / .030, .20), .45, 1.12) * mix(1., .72, tree), light, uLight);
  return light * through + mix(night, day, uLight) * mist;
}
`;

export const load = loadPlate("forest", { shader, drift: [0.9, 0.9, 0.45] });
