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
// sheet lightning behind the clouds of the far storm: never sharp, never bright, one soft flicker in a dozen seconds
float storm(vec3 dir) {
  float light = 0.;
  for (int k = 0; k < 2; k++) {
    float t = uTime / (11. + 5. * float(k)) + .37 * float(k), n = floor(t), s = fract(t) * (11. + 5. * float(k));
    float a = fract(sin(n * 91.7 + float(k) * 47.3) * 4375.5);
    float pulse = smoothstep(0., .35, s) * exp(-max(s - .35, 0.) * 2.2);
    vec2 off = (dir.xz / dir.y - vec2(-.34 + .68 * a, .10)) * vec2(3.2, 6.5);
    light += pulse * exp(-dot(off, off)) * (.5 + .5 * a);
  }
  return light;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 8.) * mix(.10, .30, uLight) * smoothstep(20., 160., far);
  light = desertAir(light, at, dir, 110000.);
  if (uLight < 1.) {
    float share, one = exact(at, share), cloud = dot(light, vec3(.3, .5, .2));
    light += (1. - share) * (1. - uLight) * storm(dir) * vec3(.62, .52, .95) * (.05 + cloud * .9);
  }
  return light;
}
`;

export const load = loadPlate("saguaro-bloom", { shader, drift: [0.08, 0.08, 0.03] });
