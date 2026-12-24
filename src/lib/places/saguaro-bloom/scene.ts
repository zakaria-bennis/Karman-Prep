/* Wind: light, 3 m/s, to where the clouds go; the storm of the evening is far off. Saguaros and brittlebush in flower, west of Tucson (scripts/dev/saguaro-bloom-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// bushes and their flowers nod; a saguaro weighs six tons and does not
vec2 stir(vec2 at, float far) {
  vec3 c = textureLod(uDay, at, 0.).rgb;
  float gold = smoothstep(.10, .30, c.r - c.b) * smoothstep(.30, .55, c.r);
  return mix(at, breeze(at, far, 60.), standing(at) * (1. - smoothstep(1.4, 2.4, tall(at))) * max(gold, .8));
}
// sheet lightning inside the clouds of the far storm: a glow, never a flash, once in some twenty seconds
float storm(vec3 dir) {
  float t = uTime / 21. + .55, n = floor(t), a = fract(sin(n * 91.7) * 4375.5), b = fract(sin(n * 47.3 + 1.) * 7531.1);
  float s = fract(t) * 21. - 5. * b;
  float pulse = smoothstep(0., .9, s) * exp(-max(s - .9, 0.) * 1.3);
  vec2 off = (dir.xz / dir.y - vec2(-.36 + .40 * a, .11 + .05 * b)) * vec2(3.4, 7.);
  return pulse * exp(-dot(off, off)) * (.6 + .4 * a);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 8.) * mix(.10, .30, uLight) * smoothstep(20., 160., far);
  light = desertAir(light, at, dir, 110000.);
  if (uLight < 1.) {
    float share, one = exact(at, share), cloud = dot(light, vec3(.3, .5, .2));
    light += (1. - share) * (1. - uLight) * storm(dir) * vec3(.62, .70, .95) * (.03 + cloud * .7);
  }
  return light;
}
`;

export const load = loadPlate("saguaro-bloom", { shader, drift: [0.08, 0.08, 0.03] });
