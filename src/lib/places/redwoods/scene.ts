/* Among giant redwoods in May, rhododendrons in flower, the low sun or the moon falling through a little mist (scripts/dev/redwoods-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return breeze(at, mask(at));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the mist wanders between the trunks, and the beams that fall through it breathe as the crowns move above
  float deep = smoothstep(9., 60., min(far, 160.));
  float shaft = beams(at, mix(vec2(-.65, -.60), vec2(-.90, -.45), uLight));
  float mist = wandering(dir, min(far, 160.));
  light *= 1. + deep * (shaft - .30) * .9;
  light += mix(vec3(.0135, .0180, .0250), vec3(.30, .245, .165), uLight) * (deep * shaft * .30 + mist * .42);
  light = calm(opened(wander(light, at, dir, .58, .4), .75), .62, .54);
  light += motes(at, far) * smoothstep(.05, .45, shaft) * mix(vec3(.030, .036, .044), vec3(.95, .78, .50), uLight);
  return damp(light, dir, far, vec3(.004, .007, .010), vec3(.44, .42, .36));
}
`;

export const load = loadPlate("redwoods", {
  shader: WOODS + shader,
  drift: [0.045, 0.06, 0.02],
});
