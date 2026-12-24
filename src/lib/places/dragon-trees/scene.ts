/* Wind: light, 2 m/s, to where the clouds go. Dragon trees on a green high plain, shadows of clouds sailing over it (scripts/dev/dragon-trees-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return mix(at, breeze(at, far, 60.), leafy(at)); }
// the full moon just risen, 14 degrees to the left and as high as in the drawing: half a degree wide, dull gold in low air
vec3 moon(vec3 dir) {
  vec3 to = vec3(-.2408, .9658, .0958);
  vec3 off = normalize(dir) - to;
  float d = length(off) / .0048;
  float seas = smoothstep(.35, .65, noise(off.xz * 17. + .37)) * .35;
  float disc = smoothstep(1.05, .95, d);
  return vec3(1., .70, .34) * (disc * (1.25 - seas) * 1.6 + .10 * exp(-d * .28) + .035 * exp(-d * .05));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 9.) * mix(.18, .30, uLight) * smoothstep(20., 120., far);
  light = desertAir(light, at, dir, 60000.);
  if (uLight < 1.) {
    float share, one = exact(at, share);
    light += (1. - share) * (1. - uLight) * moon(dir);
  }
  return light;
}
`;

export const load = loadPlate("dragon-trees", { shader, drift: [0.12, 0.1, 0.04] });
