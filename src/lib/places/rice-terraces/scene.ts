/* Rice terraces under water, wooded ridges in the mist behind them (scripts/dev/rice-terraces-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); light, 1.5 m/s: ripples in patches with calm lanes between, grass
 * tips nod, mist slides along the ridges, the shadows of clouds with it. Earth lies still. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
float wet(vec2 at) { return smoothstep(.55, .8, mask(at)); }
// grass is green or straw and stands on dry land; bare red earth between it lies still
float grassy(vec2 at) {
  vec3 c = textureLod(uDay, at, 0.).rgb;
  return smoothstep(.0, .05, c.g - c.r * .97) * (1. - smoothstep(.1, .4, mask(at)));
}
// the pools climb the hill along one slope: how far off they lie, without the steps that a picture of distances has
float reach(vec3 dir) { return 70.6 / max(.143 * dir.y - dir.z, .12); }
vec2 stir(vec2 at, float far) {
  if (far > 330.) return at;
  vec2 water = rippled(at, reach(normalize(look(at))), .0075);
  vec2 nod = sway(at, far, .10) * grassy(at);
  return at + water + nod * grassy(at + nod);
}
// how much of a point is far land seen between needles: the picture of distances holds one or the other, so ask round it
float between(vec2 at, out float beyond) {
  float sum = 0., all = 0.;
  beyond = 0.;
  for (int i = -1; i <= 1; i++)
    for (int j = -1; j <= 1; j++) {
      float d = far(at + vec2(float(i), float(j)) / vec2(1920., 1200.)), w = exp(-.45 * float(i * i + j * j));
      sum += w * smoothstep(700., 1700., d);
      all += w;
      beyond = max(beyond, d);
    }
  return sum / all;
}
vec3 veil(vec3 light, vec3 dir, float far);
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (skyAt(at) > .5) return light;
  float w = wet(at);
  if (w > 0. && dir.z < -.02) {
    // what a pool shows is the sky up there, where the sight line leaves the water: clouds sail through it, all pools
    // together, as far from one another as they stand in the sky
    vec2 up = dir.xy / -dir.z;
    float cloud = two(up * .055 + .31, vec2(-WIND, .15) * .0032) - .5;
    // and a breath of wind goes over it, paddy after paddy: rough water shows more of the bright sky low down
    vec2 p = spot(dir, reach(dir));
    float breath = gust(p * vec2(1., .8), 46.) - .35;
    float fine = noise(p * vec2(.16, .10) + vec2(-WIND, .3) * uTime * .10) - .5;
    light *= 1. + w * (cloud * mix(.55, .60, uLight) + breath * mix(.13, .11, uLight) + fine * breath * .22);
  }
  light *= mix(1., shadow(at, dir, 1700., .62, 120., 900.), uLight);
  float beyond, open = dir.z > -.34 && dir.z < .02 ? between(at, beyond) : 0.;
  vec3 here = open < 1. ? veil(light, dir, min(far, 600.)) : light;
  return open > 0. ? mix(here, veil(light, dir, max(beyond, far)), open) : veil(light, dir, far);
}
vec3 veil(vec3 light, vec3 dir, float far) {
  vec3 air = mix(vec3(.118, .125, .150), vec3(.52, .56, .60), uLight);
  light = airlight(light, dir, far, mix(80000., 66000., uLight), air);
  // mist fills the valley floors, and every ridge stands out of it; its top swells and slides along: 1.5 m/s, ten kilometres off
  float down = dir.z * far;
  vec2 p = dir.xz / dir.y * vec2(5., 11.);
  float swell = noise(p + vec2(-WIND * uTime * .00012, .2)) * .6 + noise(p * 2.7 + vec2(-WIND * uTime * .0003, .7)) * .4;
  float deep = smoothstep(-420., -1150., down + (swell - .5) * 800.) * smoothstep(1200., 5000., far);
  // at dusk the mist is the palest thing in the valley: it holds the last light of the whole sky
  return mix(light, air * mix(1.75, 1.3, uLight), deep * mix(.7, .55, uLight));
}
`;

export const load = loadPlate("rice-terraces", {
  shader:
    "#define BREEZE 1.5 // light: ripples in patches, a mirror between\n" + OPEN_LAND + shader,
  drift: [1.1, 1.0, 0.35],
});
