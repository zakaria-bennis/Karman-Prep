/* Rice terraces under water, wooded ridges in the mist behind them (scripts/dev/rice-terraces-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); light, 1.5 m/s: ripples in patches with calm lanes between, grass
 * tips nod, mist slides along the ridges, the shadows of clouds with it. Earth lies still. */
import { HEIGHTS } from "@/lib/places/heights";
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
float wet(vec2 at) { return smoothstep(.55, .8, mask(at)); }
// grass is green or straw and stands on dry land; bare red earth between it lies still
float grassy(vec2 at) {
  vec3 c = textureLod(uDay, at, 0.).rgb;
  return smoothstep(.0, .05, c.g - c.r * .97) * (1. - smoothstep(.1, .4, mask(at)));
}
vec2 stir(vec2 at, float far) {
  if (far > 330.) return at;
  vec2 water = rippled(at, far, .0075);
  vec2 nod = sway(at, far, .10) * grassy(at);
  return at + water + nod * grassy(at + nod);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (skyAt(at) > .5) return light;
  float w = wet(at);
  if (w > 0. && dir.z < -.02) {
    // what a pool shows is the sky up there, where the sight line leaves the water: clouds sail through it, all pools
    // together, as far from one another as they stand in the sky
    vec2 up = dir.xy / -dir.z;
    float cloud = two(up * .055 + .31, vec2(-WIND, .15) * .0032) - .5;
    // and a breath of wind goes over it, paddy after paddy: rough water shows more of the bright sky low down
    vec2 p = spot(dir, far);
    float breath = gust(p * vec2(1., .8), 46.) - .35;
    float fine = noise(p * vec2(.16, .10) + vec2(-WIND, .3) * uTime * .10) - .5;
    light *= 1. + w * (cloud * mix(.55, .60, uLight) + breath * mix(.13, .11, uLight) + fine * breath * .22);
  }
  light *= mix(1., shadow(at, dir, 1700., .62, 120., 900.), uLight);
  vec3 air = mix(vec3(.052, .060, .085), vec3(.47, .53, .60), uLight);
  light = airlight(light, dir, far, mix(26000., 24000., uLight), air);
  // mist lies in the valley between the hillside and the ridges, and slides along them
  float mist = far > 420. ? valleyMist(dir, far, 420., -105., 62., mix(.0011, .0010, uLight), 2300.) : 0.;
  return mix(light, air * mix(1.15, 1.28, uLight), mist * .85);
}
`;

export const load = loadPlate("rice-terraces", {
  shader:
    "#define BREEZE 1.5 // light: ripples in patches, a mirror between\n" +
    HEIGHTS +
    OPEN_LAND +
    shader,
  drift: [1.1, 1.0, 0.35],
});
