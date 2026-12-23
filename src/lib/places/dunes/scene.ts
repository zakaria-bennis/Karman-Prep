/* A great dune and its hollow, with the wind carrying sand over it (scripts/dev/dunes-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return sky(at, .006); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .95);
  light *= 1. - land * shadows(p, 7.) * mix(.16, .34, uLight);
  float lit = dot(light, vec3(.3, .5, .2));
  vec3 grain = mix(vec3(.085, .110, .150), vec3(1.02, .66, .36), uLight);
  // threads are far too fine to see from far off
  float sand = threads(p, 6.5) * land * smoothstep(420., 60., far) * smoothstep(8., 30., far);
  light = mix(light, grain * (lit * 1.9 + .02), sand * .28);
  float plume = smoke(at, far, vec2(-.045, .020), .034);
  light = mix(light, grain * mix(.55, .80, uLight), min(plume, 1.) * .42);
  vec3 haze = mix(vec3(.028, .040, .060), vec3(.62, .60, .56), uLight);
  return mix(light, haze, (1. - exp(-far * .000035)) * land);
}
`;

export const load = loadPlate("dunes", { shader, drift: [0.3, 0.25, 0.12] });
