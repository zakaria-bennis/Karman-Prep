/* One sharp peak standing alone over a sea of lower mountains, in deep snow: a clear cold morning, and dusk when the
 * last light is leaving its tip (scripts/dev/sharp-peak-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0045);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - smoothstep(50000., 58000., far), open = isSky(far);
  // clear air, pale where one looks through most of it
  vec3 low = mix(vec3(.066, .058, .090), vec3(.55, .69, .87), uLight);
  light = mix(light, low, uLight * open * exp(-max(dir.z, 0.) * mix(9., 15., uLight)) * .92);
  // dusk: warm low down, deep blue overhead, in one long slope; the stars are what stands out of the photograph's own glow
  if (open > .5 && uLight < 1.) {
    vec3 round = min(min(texture(uNight, at + vec2(.0035, 0.)).rgb, texture(uNight, at - vec2(.0035, 0.)).rgb),
                     min(texture(uNight, at + vec2(0., .0045)).rgb, texture(uNight, at - vec2(0., .0045)).rgb));
    vec3 own = texture(uNight, at).rgb;
    float star = max(0., dot(own * own - round * round, vec3(.33)) - .05) * uTopNight * smoothstep(.05, .20, dir.z);
    float up = clamp((dir.z + .02) / .25, 0., 1.);
    vec3 evening = mix(vec3(.128, .088, .104), vec3(.016, .027, .064), 1. - pow(1. - up, 1.7));
    light = mix(evening + star * vec3(.9, .95, 1.1), light, uLight);
  }
  light *= mix(1., mix(.62, 1.04, cloudShade(dir, far, 5200.)), smoothstep(400., 1800., far) * uLight);
  // at dusk the shadow of the earth has climbed all but the highest of it
  float tall = dir.z * far + 90. * (noise(vec2(at.x * 5., at.y * 3.)) - .5);
  vec3 shade = dot(light, vec3(.3, .5, .2)) * vec3(.27, .35, .60);
  light = mix(mix(light, shade, (1. - smoothstep(-190., 170., tall)) * (1. - open)), light, uLight);
  float air = airOver(far, mix(.000030, .000019, uLight), 34000.) * land;
  light = mix(light, low, air);
  light = max(light, low * .94 * step(30000., far) * step(-.03, dir.z) * (1. - smoothstep(-.004, .06, dir.z))); // no dark thread at the horizon
  // mist lying in the deep valleys behind
  float mist = valleyMist(dir, far, 6300., -1150., 190., .00030, 12000.) * land;
  return mix(light, mix(vec3(.048, .054, .096), vec3(.80, .87, .95), uLight), mist * .85);
}
`;

export const load = loadPlate("sharp-peak", { shader, drift: [0.12, 0.12, 0.05] });
