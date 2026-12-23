/* A still alpine lake under the measured Teton range, with the northern lights at night (scripts/dev/lake-scene.py). */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
// slow swells of brightness and small sideways sway, the same for the lights and for their mirror
float along(float x, float speed) { return noise(vec2(x, uTime * speed)) - .5; }
// a breath of wind that wanders over the lake
float breath(vec2 at, float far) {
  vec2 p = vec2((at.x - .5) * 1.1 - uTime * .0021, log(far) * .22 + uTime * .0009);
  return smoothstep(.46, .74, noise(p * vec2(.55, 1.)));
}
vec2 stir(vec2 at, float far) {
  float open = smoothstep(.965, .998, texture(uDepth, at).g);
  vec2 sway = vec2(along(at.x * .23, .0016) * .006 * (1. - uLight), 0.);
  sway += vec2(sin(uTime * .0062) * .006, 0.) * uLight;
  vec2 to = at + open * sway;
  // the water: ripples that shrink with distance and come slowly toward the shore
  float water = mask(at);
  if (water > .01) {
    float deep = log(far);
    vec2 p = vec2((at.x - .5) * 3.1, deep * .9);
    float a = noise(p + vec2(uTime * .0031, uTime * .0105)) - .5;
    float b = noise(p * 2.3 - vec2(uTime * .0062, -uTime * .0170)) - .5;
    float c = noise(p * vec2(4.1, 6.3) + vec2(uTime * .0090, uTime * .0290)) - .5;
    float size = .0052 * smoothstep(300., 9., far) + .0008 * smoothstep(900., 200., far);
    float wind = .55 + 1.1 * breath(at, far);
    vec2 by = vec2((b + c * .6) * .28, a * .8 + b * .8 + c * .7) * size * wind;
    // never reach onto a stone or the far shore
    to += by * water * mask(at + by) * mask(at + by * 2.);
  }
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float water = mask(at), night = 1. - uLight;
  // the lights breathe; only what is green follows
  float green = clamp((light.g - light.r) / (light.g + light.r + .004) * 2.6 - .15, 0., 1.);
  float swell = along(at.x * .31 + uTime * .0012, .0021) * 1.5 + along(at.x * 1.3 - uTime * .0019, .0043) * .8;
  light *= 1. + swell * green * night;
  // wind takes a little of the mirror
  float wind = breath(at, far) * water * smoothstep(12., 60., far);
  light = mix(light, mix(vec3(.010, .017, .027), vec3(.30, .43, .52), uLight), wind * .08);
  // the air, and thin mist standing on the far water
  float sky = step(50000., far);
  float air = 1. - exp(-far * mix(.000022, .000012, uLight) * (1. - sky));
  // mist hangs at one distance, just above the far water, so nothing behind it can show in its shape
  float height = uEye + dir.z * 1100.;
  float roll = noise(vec2(at.x * .55 - uTime * .0011, .2 + height * .0011)) * .62
             + noise(vec2(at.x * 1.6 - uTime * .0024, .7 + height * .0042 - uTime * .0012)) * .38;
  float mist = smoothstep(180., 640., far) * smoothstep(.28, .74, roll) * exp(-abs(height) / 15.) * .6;
  vec3 haze = mix(vec3(.020, .032, .050), vec3(.47, .57, .70), uLight);
  vec3 white = mix(vec3(.030, .046, .064), vec3(.74, .79, .84), uLight);
  light = mix(light, haze, air);
  return mix(light, white, mist);
}
`;

export const load = loadPlate("lake", { shader, drift: [0.16, 0.1, 0.05] });
