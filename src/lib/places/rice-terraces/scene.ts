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
// how much of a point is sky: the same question, or the far skyline climbs in steps
float open(vec2 at) {
  float sum = 0., all = 0.;
  for (int i = -1; i <= 1; i++)
    for (int j = -1; j <= 1; j++) {
      float w = exp(-.6 * float(i * i + j * j));
      sum += w * skyAt(at + vec2(float(i), float(j)) / vec2(1920., 1200.));
      all += w;
    }
  return sum / all;
}
vec3 overhead(vec2 to) {
  float v = clamp(1. - to.y / radians(MIRROR), .01, .99) * .5;
  vec2 q = vec2(to.x / 6.2832 + .5, v);
  return exp((mix(texture(uMirror, q + vec2(0., .5)).rgb, texture(uMirror, q).rgb, uLight) * 2. - 1.) * 1.4); // 1.4: mirror.py
}
// how many times the light the mirrored clouds give of what they gave at the first moment. The sky's own, 5 degrees up, go .05 degrees a
// second: that is .010 of their height, and those a pool shows are nearer, so faster, the higher the more. That would
// tear them in the end, so it counts for a minute and a half either way, while the next three minutes take over (sky.ts)
vec3 mirrored(vec3 dir) {
  vec2 to = vec2(atan(dir.x, dir.y), asin(-dir.z));
  float all = .0024, own = .010 * sin(to.y) - all;
  float now = mod(uTime + 90., 180.) - 90., next = now - 90. * sign(now + 1e-4), late = smoothstep(.25, .8, abs(now) / 90.);
  vec2 gone = vec2(-WIND * all * uTime, 0.);
  vec3 there = mix(overhead(to + gone + vec2(-WIND * own * now, 0.)), overhead(to + gone + vec2(-WIND * own * next, 0.)), late);
  float mud = mix(.36, .60, uLight); // what the bottom gives besides, measured on the drawn pools
  return (there + mud) / (overhead(to) + mud);
}
vec3 veil(vec3 light, vec3 dir, float far);
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sky = dir.z > -.08 ? open(at) : 0.;
  if (sky > .99) return light;
  if (sky > 0.) {
    // sky and ridge are mixed in the picture's own edge: take each clean, from two dots over and under it
    vec3 most = light, least = light;
    for (int i = -1; i <= 1; i += 2) {
      vec2 by = at + vec2(0., float(i) * 2.5 / 1200.);
      vec3 a = texture(uDay, by).rgb, b = texture(uNight, by).rgb, c = mix(b * b * uTopNight, a * a * uTopDay, uLight);
      most = max(most, c);
      least = min(least, c);
    }
    return mix(veil(least, dir, min(far, 30000.)), most, sky);
  }
  float w = wet(at);
  if (w > 0. && dir.z < -.02) {
    // what a pool shows is the sky up there, where the sight line leaves the water: the clouds drawn in it are taken
    // out and laid back where they stand by now. Only where it does show sky: under a bank it is brown to the bottom, and
    // the day tells the two apart for the evening too, whose clouds are orange
    vec3 noon = texture(uDay, at).rgb;
    float shows = smoothstep(.62, .80, noon.b * noon.b / max(noon.r * noon.r, 1e-3));
    light *= mix(vec3(1.), mirrored(dir), w * shows);
    // the gold rims drawn on the evening's clouds would stay behind when the clouds go: they keep a third of their gold
    float gold = smoothstep(1.08, 1.5, light.r / max(light.b, 1e-4)) * w * shows * (1. - uLight) * .67;
    light = mix(light, dot(light, vec3(.25, .60, .15)) * vec3(1.03, 1., .97), gold);
    // and a breath of wind goes over it, paddy after paddy: rough water shows more of the bright sky low down
    vec2 p = spot(dir, reach(dir));
    float breath = gust(p * vec2(1., .8), 46.) - .35;
    float fine = noise(p * vec2(.16, .10) + vec2(-WIND, .3) * uTime * .10) - .5;
    light *= 1. + w * (breath * mix(.13, .11, uLight) + fine * breath * .22);
  }
  light *= mix(1., mix(1.34, 1.12, w), uLight * (1. - smoothstep(330., 900., far))); // the sun on the near hill, not on the sky in its pools
  light *= mix(1., shadow(at, dir, 1700., .62, 120., 900.), uLight);
  float beyond, gap = dir.z > -.34 && dir.z < .02 ? between(at, beyond) : 0.;
  vec3 here = gap < 1. ? veil(light, dir, min(far, 600.)) : light;
  return gap > 0. ? mix(here, veil(light, dir, max(beyond, far)), gap) : veil(light, dir, far);
}
vec3 veil(vec3 light, vec3 dir, float far) {
  vec3 air = mix(vec3(.118, .125, .150), vec3(.52, .58, .65), uLight);
  // mist lies in the valley behind the trees and on every valley floor beyond, and each ridge stands out of it; it is
  // uneven, its top swells, and it slides along: 1.5 m/s, ten kilometres off
  float down = dir.z * far;
  vec2 p = dir.xz / dir.y * vec2(5., 11.);
  float swell = noise(p + vec2(-WIND * uTime * .00075, .2)) * .6 + noise(p * 2.7 + vec2(-WIND * uTime * .0019, .7)) * .4;
  light = airlight(light, dir, far, mix(52000., 40000., uLight) * mix(1.25, .8, swell), air);
  float deep = smoothstep(-370., -1130., down + (swell - .5) * 900.) * smoothstep(900., 3200., far);
  // at dusk the mist is the palest thing in the valley: it holds the last light of the whole sky
  return mix(light, air * mix(1.75, 1.3, uLight), deep * mix(.77, .67, uLight));
}
`;

export const load = loadPlate("rice-terraces", {
  shader:
    "#define BREEZE 1.5 // light: ripples in patches, a mirror between\n" + OPEN_LAND + shader,
  drift: [1.1, 1.0, 0.35],
});
