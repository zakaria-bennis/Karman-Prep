/* Eagle Mesa and its spire over open desert, with cloud shadows crossing it (scripts/dev/red-buttes-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return breeze(sky(at, .007), far, 90.); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .4);
  light *= 1. - land * shadows(p, 9.) * mix(.18, .42, uLight) * smoothstep(60., 500., far);
  // dust goes low over the flats, only beyond the brush
  vec3 dust = mix(vec3(.060, .072, .098), vec3(.78, .50, .34), uLight);
  light = mix(light, dust, threads(p * .4, 2.6) * land * smoothstep(120., 400., far) * smoothstep(2600., 1200., far) * .10);
  return air(light, dir, far, mix(vec3(.034, .050, .078), vec3(.56, .60, .66), uLight), .000040);
}
`;

export const load = loadPlate("red-buttes", { shader, drift: [0.16, 0.12, 0.05] });
