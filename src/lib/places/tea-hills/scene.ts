/* Tea on the hills of Munnar in Kerala (scripts/dev/tea-hills-scene.py): mist in the valleys, the shadows of clouds.
 * Wind: light, 3 m/s, the way the clouds go (DOWNWIND, sky.ts). From up here a leaf that trembles moves by less than a dot,
 * so none does: what one sees is mist sliding along the valleys and the shadows of clouds crossing the hills. */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${HEIGHTS}
vec2 stir(vec2 at, float far) { return at; }
// Mist fills the valleys to one height, so that the hills stand out of it. How much of it lies before each dot is in the mask, worked
// out from the exact land (scripts/dev/tea-hills-mask.py); here its banks slide with the wind, long and low, on the level of its top
float lying(vec2 at, vec3 dir) {
  float reach = min((uEye + 131.) / max(-dir.z, .001), 7000.);
  vec2 p = vec2(dir.x * reach - DOWNWIND * uTime * 3., dir.y * reach);
  float bank = noise(p / vec2(1300., 700.)) * .65 + noise(p / vec2(430., 300.) + vec2(uTime * .006, .3)) * .35;
  // far off the banks lie edge on, one behind the other: they even out, or they would be lines
  float lot = -log(1. - min(mask(at), .985));
  return 1. - exp(-lot * clamp(1. + 3.4 * (bank - .5) * min(1., 800. / reach), .25, 2.));
}
// the light of the hour before sunrise, by where one looks: gold and rose toward the sun, on the left, and low; blue away from it.
// The sky, the damp air and the mist all have it, for it is one light
vec3 dawn(vec3 dir) {
  float east = smoothstep(.36, -.44, dir.x);
  vec3 c = mix(vec3(.105, .140, .200), vec3(.200, .165, .185), smoothstep(0., .5, east));
  return mix(c, vec3(.400, .235, .150), smoothstep(.45, 1., east));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float lum = dot(light, vec3(.2126, .7152, .0722));
  vec3 sun = dawn(dir);
  vec3 air = mix(sun * .72, vec3(.60, .67, .70), uLight), milk = mix(sun * 1.18, vec3(.84, .88, .90), uLight);
  if (far > 50000.) {
    vec3 day = mix(vec3(lum), light, .82) / (1. + max(lum - .40, 0.) * .62);
    // low down the haze takes the clouds in, and glows as the mist below it does
    vec3 low = light;
    vec3 glow = dawn(dir) * 1.25;
    low = mix(vec3(lum), low, 1.22) * mix(vec3(1.), glow / dot(glow, vec3(.2126, .7152, .0722)), .45);
    low = mix(low, glow, exp(-max(dir.z, 0.) / .055) * .62);
    // the rim of a far hill in the mist is part sky: without this its dark half stays behind as crumbs
    return mix(mix(max(low, 0.), day, uLight), milk, lying(at, dir));
  }
  light = mix(light, mix(vec3(lum), light, .88), uLight);
  float near = min(far, 6800.); // the farthest hill
  light *= mix(1., mix(.42, 1., cloudShade(dir + vec3(2.4, 4.7, 0.) * 2300. / near, near, 2300.)), uLight);
  light = airlight(light, dir, near, mix(26000., 34000., uLight), air);
  return mix(light, milk, min(lying(at, dir), .95));
}
`;

export const load = loadPlate("tea-hills", { shader, drift: [0.4, 0.4, 0.15] });
