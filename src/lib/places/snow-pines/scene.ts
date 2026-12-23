/* Tall pines on old snow with the low sun behind them, or the moon, and a little snow dust in the air (scripts/dev/snow-pines-scene.py). */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at; // a still day: the trees stand, only the snow moves
}
// snow falling at one distance: small soft flakes, each with its own way of swaying
float fall(vec2 at, float cells, float speed, float seed) {
  vec2 p = vec2(at.x * uPlate.x / uPlate.y, at.y) * cells;
  p.y -= mod(uTime * speed, 512.);
  p.x += sin(uTime * .21 + seed) * .35 + seed * 7.3;
  vec2 cell = floor(p);
  float r = fract(sin(dot(mod(cell, 512.), vec2(127.1, 311.7)) + seed) * 43758.5453);
  vec2 mid = .5 + .28 * vec2(sin(uTime * (.3 + r * .4) + r * 60.), cos(r * 40.));
  float size = (.018 + .03 * r) * (1. + cells * .02);
  return step(.90, r) * smoothstep(size, size * .2, length(p - cell - mid)) * (.35 + .65 * r);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float snow = fall(at, 9., .22, 1.) * .55 + fall(at, 15., .27, 2.) * .5 * step(6., far)
             + fall(at, 26., .33, 3.) * .45 * step(14., far);
  // sun and shade wander a little over the snow, as the tops of the pines move
  float ground = smoothstep(.58, .72, at.y);
  light *= 1. + (noise(at * vec2(1.1, 2.6) + vec2(uTime * .0021, uTime * .0007)) - .5) * .34 * ground;
  if (far < 50000.) light = airlight(light, dir, far, 9000., mix(vec3(.006, .009, .014), vec3(.62, .60, .58), uLight));
  return light + mix(vec3(.030, .034, .040), vec3(.70, .64, .54), uLight) * snow;
}
`;

export const load = loadPlate("snow-pines", { shader, drift: [0.07, 0.11, 0.03] });
