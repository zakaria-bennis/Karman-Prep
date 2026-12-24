/* Wind: gentle, 3 to 4 m/s, to where the clouds go. Orange poppies over whole hills, the wind running through them in waves (scripts/dev/poppies-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return mix(at, breeze(at, far, 30.), max(standing(at), smoothstep(10., 20., far))); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 9.) * mix(.18, .30, uLight) * smoothstep(20., 120., far);
  // where a gust passes, a field of flowers turns its paler side
  float wave = noise(vec2(p.x - windward() * uTime * 3.2, p.y * .8) * .012) * .6 + noise(vec2(p.x - windward() * uTime * 3.6, p.y) * .034) * .4;
  light *= 1. + land * (smoothstep(.46, .72, wave) - .3) * .13 * smoothstep(6., 30., far) * smoothstep(900., 300., far);
  return desertAir(light, at, dir, 60000.);
}
`;

export const load = loadPlate("poppies", { shader, drift: [0.05, 0.05, 0.02] });
