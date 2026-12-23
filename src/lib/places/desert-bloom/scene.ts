/* Namaqualand in flower after rain, stirred by a light wind (scripts/dev/desert-bloom-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return breeze(sky(at, .007), far, 26.); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 8.) * mix(.18, .40, uLight) * smoothstep(20., 200., far);
  return air(light, dir, far, mix(vec3(.034, .050, .076), vec3(.55, .62, .70), uLight), .000050);
}
`;

export const load = loadPlate("desert-bloom", { shader, drift: [0.05, 0.05, 0.02] });
