/* A crest of white gypsum under a clear sky, with sand smoking over it (scripts/dev/white-sands-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .35);
  float lit = dot(light, vec3(.3, .5, .2));
  vec3 grain = mix(vec3(.62, .92, 1.42), vec3(1.05, 1., .94), uLight);
  float sand = threads(p * 1.3, 5.) * land * smoothstep(300., 50., far) * smoothstep(5., 16., far);
  light = mix(light, grain * (lit * 1.5 + .015), sand * .34);
  float plume = smoke(at, far, vec2(-.050, .022), .030);
  light = mix(light, grain * mix(.105, .84, uLight), min(plume, 1.) * .45);
  return air(light, at, dir, mix(vec3(.026, .050, .100), vec3(.33, .45, .62), uLight), .000034);
}
`;

export const load = loadPlate("white-sands", { shader, drift: [0.14, 0.12, 0.06] });
