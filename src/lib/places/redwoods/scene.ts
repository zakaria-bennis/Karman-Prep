/* Among giant redwoods in May, rhododendrons in flower, the low sun or the moon falling through a little mist (scripts/dev/redwoods-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return breeze(at, mask(at));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the mist drifts through the shafts of light: they swell and fade, each in its own time
  float deep = smoothstep(9., 60., min(far, 160.));
  vec2 p = vec2(at.x * 1.1 + at.y * .22, at.y * .34);
  float slow = noise(p * .55 + vec2(uTime * .0021, -uTime * .0006)) - .5;
  float fine = noise(p * 1.7 - vec2(uTime * .0034, uTime * .0011)) - .5;
  light *= 1. + deep * (slow * .42 + fine * .24);
  light = calm(opened(wander(light, at, dir, .58, .4), .75), .62, .54);
  return damp(light, dir, far, vec3(.004, .007, .010), vec3(.44, .42, .36));
}
`;

export const load = loadPlate("redwoods", {
  shader: WOODS + shader,
  drift: [0.045, 0.06, 0.02],
});
