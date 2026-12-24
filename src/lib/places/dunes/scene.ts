/* A great dune and its hollow: sand runs over the slopes and smokes off the crests (scripts/dev/dunes-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .95);
  light *= 1. - land * shadows(p, 11.) * mix(.16, .26, uLight);
  // the wind of the ripples (dunes-scene.py), from the left and toward the great dune
  float some = (1. - smoothstep(900., 2200., far)) * land;
  light = drifting(light, running(p, far) * some * .8);
  // by night the mountain has the same moon on it as the sand, and kilometres of air before it
  float share, off = exact(at, share), away = smoothstep(1600., 4200., off) * share * land * (1. - uLight);
  light = mix(light, dot(light, vec3(.25, .65, .10)) * vec3(.66, .76, .90) + vec3(.008, .0105, .0145), away * .9);
  light = desertAir(light, at, dir, 32000.);
  vec3 lit = mix(vec3(.060, .068, .080), vec3(.80, .56, .36), uLight);
  light = mix(light, lit, smoking(at, far, 1., 18., 700.) * mix(.42, .22, uLight));
  return grains(light, at, far, mix(.6, 1., uLight));
}
`;

export const load = loadPlate("dunes", { shader, drift: [0.3, 0.25, 0.12] });
