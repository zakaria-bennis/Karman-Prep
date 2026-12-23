/* A still alpine lake under the measured Teton range, with the northern lights at night (scripts/dev/lake-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { WATER } from "./water";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  float open = smoothstep(.965, .998, texture(uDepth, at).g);
  vec2 sway = vec2(along(at.x * .23, .0016) * .006 * (1. - uLight), 0.);
  sway += vec2(sin(uTime * .0062) * .006, 0.) * uLight;
  vec2 to = at + open * sway;
  to += ripple(at, far, .0052, 300.);
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float water = mask(at), night = 1. - uLight;
  if (water > .5) far = reach(at);
  // the lights breathe; only what is green follows
  float green = clamp((light.g - light.r) / (light.g + light.r + .004) * 2.6 - .15, 0., 1.);
  float swell = along(at.x * .31 + uTime * .0012, .0021) * 1.5 + along(at.x * 1.3 - uTime * .0019, .0043) * .8;
  light *= 1. + swell * green * night;
  // wind takes a little of the mirror
  float wind = breath(at, far) * water * smoothstep(12., 60., far);
  light = mix(light, mix(vec3(.010, .017, .027), vec3(.30, .43, .52), uLight), wind * .08);
  light = lifted(light, .014 * uLight * step(far, 50000.));
  // the air, and thin mist standing on the far water
  float sky = step(50000., far);
  float air = 1. - exp(-far * mix(.000022, .000012, uLight) * (1. - sky));
  // mist hangs at one distance, just above the far water, so nothing behind it can show in its shape
  float height = uEye + dir.z * 1100.;
  float roll = noise(vec2(at.x * .55 - uTime * .0011, .2 + height * .0011)) * .62
             + noise(vec2(at.x * 1.6 - uTime * .0024, .7 + height * .0042 - uTime * .0012)) * .38;
  float mist = smoothstep(180., 640., far) * smoothstep(.28, .74, roll) * exp(-abs(height) / 15.) * .6;
  vec3 haze = mix(vec3(.020, .032, .050), vec3(.33, .42, .55), uLight);
  vec3 white = mix(vec3(.030, .046, .064), vec3(.74, .79, .84), uLight);
  light = mix(light, haze, air);
  return mix(light, white, mist);
}
`;

export const load = loadPlate("lake", { shader, drift: [0.16, 0.1, 0.05] });
