/* A white glade between frosted pines on a still morning, or by the moon, with a little snow coming down (scripts/dev/snow-pines-scene.py). */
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
  return step(.80, r) * smoothstep(size, size * .2, length(p - cell - mid)) * (.35 + .65 * r);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // moonlight has one color
  light = mix(mix(light, dot(light, vec3(.25, .5, .25)) * vec3(.62, .92, 1.42), .8), light, uLight);
  float snow = fall(at, 9., .22, 1.) * .55 + fall(at, 15., .27, 2.) * .5 * step(6., far)
             + fall(at, 26., .33, 3.) * .45 * step(14., far);
  // thin frost haze moves between the far trees
  float haze = smoothstep(20., 120., far) * step(far, 50000.) * max(.4 + (noise(at * vec2(.5, .9) + vec2(uTime * .0024, 0.)) - .5) * 1.8, 0.);
  light += mix(vec3(.012, .020, .034), vec3(.085, .095, .115), uLight) * haze;
  return light + mix(vec3(.060, .085, .125), vec3(.62, .64, .68), uLight) * snow;
}
`;

export const load = loadPlate("snow-pines", { shader, drift: [0.07, 0.11, 0.03] });
