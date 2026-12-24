/* A crest of white gypsum, its finest sand running before the wind (scripts/dev/white-sands-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return mix(at, breeze(at, far, 60.), leafy(at)); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .35);
  light *= 1. - land * shadows(p, 11.) * mix(.14, .20, uLight) * smoothstep(30., 300., far);
  light = drifting(light, running(p, far) * (1. - smoothstep(900., 2400., far)) * land * .85);
  light = desertAir(light, at, dir, 90000.);
  vec3 lit = mix(vec3(.085, .096, .115), vec3(.92, .80, .78), uLight);
  return mix(light, lit, smoking(at, far, 1., 14., 700.) * .40);
}
`;

export const load = loadPlate("white-sands", { shader, drift: [0.14, 0.12, 0.06] });
