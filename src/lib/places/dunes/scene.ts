/* A great dune and its hollow: sand runs over the slopes and smokes off the crests (scripts/dev/dunes-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return at; }
// the picture there without its fine lines; "edge": how one-sided the light is there: most where sun meets shade
vec3 plain(vec2 at, out float edge) {
  vec3 sum = vec3(0.);
  vec2 lean = vec2(0.);
  for (int i = 0; i < 16; i++) {
    float turn = float(i) * 2.4, wide = sqrt((float(i) + .5) / 16.);
    vec2 to = vec2(cos(turn), sin(turn)) * wide, q = at + to * vec2(.0105, .0168);
    vec3 night = texture(uNight, q).rgb, day = texture(uDay, q).rgb;
    vec3 one = mix(night * night * uTopNight, day * day * uTopDay, uLight);
    sum += one;
    lean += to * dot(one, vec3(.3, .5, .2));
  }
  edge = length(lean) / max(dot(sum, vec3(.3, .5, .2)), .0001);
  return sum / 16.;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  if (land < .5) {
    // the last trees on the far mountain, half sky already: as pale as the air before them
    vec3 up = texture(uDay, at - vec2(0., .012)).rgb;
    up *= up * uTopDay;
    float dim = dot(light, vec3(.3, .5, .2)) / max(dot(up, vec3(.3, .5, .2)), .0001);
    light = mix(light, up * .9, (1. - smoothstep(.6, .92, dim)) * uLight);
  }
  // the ripples nearest the eye were cut too deep: worn down in the sun, here more and there less, as wind does; in the
  // shade, where they were hardly to be seen, brought out by the light of the sky. Grass stays as it is
  float close = smoothstep(230., 40., far) * land, off, share;
  off = exact(at, share);
  float hill = smoothstep(1600., 4200., off) * share * land;
  if (land > .5) {
    float edge;
    vec3 even = plain(at, edge);
    float is = dot(light, vec3(.3, .5, .2)), was = max(dot(even, vec3(.3, .5, .2)), .0001);
    float sand = smoothstep(mix(.35, .14, uLight), mix(.6, .32, uLight), is / was);
    float sun = smoothstep(mix(.012, .10, uLight), mix(.026, .22, uLight), was);
    float worn = mix(.60, .90, smoothstep(.35, .65, noise(ground(dir, far, .95) / 23.)));
    light = mix(light, even, close * sand * sun * (1. - smoothstep(.07, .16, edge)) * worn);
    light = max(light + (light - even) * 1.5 * (1. - sun) * (1. - smoothstep(.015, .05, edge)) * (1. - hill) * sand, light * .4);
    // one mountain, not two: less of its own patches
    light = mix(light, even, hill * mix(.35, .25, uLight));
  }
  vec2 p = ground(dir, smoothFar(at), .95);
  light *= 1. - land * shadows(p, 11.) * mix(.16, .26, uLight);
  // the wind of the ripples (dunes-scene.py), from the left and toward the great dune
  float some = (1. - smoothstep(900., 2200., far)) * land;
  light = drifting(light, running(p, far) * some * .8);
  // by night the mountain has the same moon on it as the sand, and kilometres of air before it
  float away = hill * (1. - uLight);
  light = mix(light, dot(light, vec3(.25, .65, .10)) * vec3(.50, .60, .74) + vec3(.0125, .0170, .0235), away * .92);
  // and by day it is rock, darker than the sky behind it: its shade was the sky's own blue, and one saw through it
  float rock = dot(light, vec3(.3, .5, .2));
  light = mix(light, mix(vec3(rock) * vec3(.94, .98, 1.12), light, .38) * .74, hill * uLight);
  light = desertAir(light, at, dir, 32000.);
  vec3 lit = mix(vec3(.060, .068, .080), vec3(.80, .56, .36), uLight);
  light = mix(light, lit, smoking(at, far, 1., 18., 700.) * mix(.42, .22, uLight));
  return grains(light, at, far, mix(.6, 1., uLight));
}
`;

export const load = loadPlate("dunes", { shader, drift: [0.3, 0.25, 0.12] });
