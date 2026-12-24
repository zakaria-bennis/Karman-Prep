/* A crest of white gypsum, its finest sand running before the wind (scripts/dev/white-sands-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// the few bushes sway, dark and not blue as the shade is; the sand lies still
vec2 stir(vec2 at, float far) {
  vec3 c = textureLod(uDay, at, 0.).rgb;
  return mix(at, breeze(at, far, 60.), smoothstep(.52, .56, at.x) * (1. - smoothstep(.34, .46, c.g)) * (1. - smoothstep(.02, .07, c.b - c.r)));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .35);
  light *= 1. - land * shadows(p, 11.) * mix(.16, .28, uLight) * smoothstep(20., 220., far);
  light = drifting(light, running(p, far) * (1. - smoothstep(900., 2400., far)) * land * mix(.90, 1.15, uLight));
  light = desertAir(light, at, dir, 90000.);
  vec3 lit = mix(vec3(.085, .096, .115), vec3(.92, .80, .78), uLight);
  return mix(light, lit, smoking(at, far, 1., 14., 700.) * .40);
}
`;

export const load = loadPlate("white-sands", { shader, drift: [0.14, 0.12, 0.06] });
