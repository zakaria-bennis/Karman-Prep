/* A lowland rainforest: beams of sun or of the moon among palms, lianas and leaves as long as a man (scripts/dev/jungle-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return breeze(at, mask(at));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // warm wet air: mist wanders through it, and the beams breathe
  float deep = smoothstep(7., 45., min(far, 130.));
  float shaft = beams(at, vec2(.02, -.70));
  float mist = wandering(dir, min(far, 130.));
  light *= 1. + deep * (shaft - .30) * .9;
  light += mix(vec3(.0110, .0165, .0190), vec3(.28, .26, .15), uLight) * (deep * shaft * .30 + mist * .50);
  light = calm(opened(wander(light, at, dir, .55, .4) * mix(1., 1.5, uLight), 1.0), .60, .70);
  // the wet air of the clearing gives light of its own: it fills the shade in the middle, and the edges stay deep
  vec2 off = (at - vec2(.52, .50)) * vec2(1.9, 1.7);
  light += uLight * vec3(.0288, .0345, .0238) * exp(-dot(off, off) * 1.6);
  light += motes(at, far) * smoothstep(.05, .45, shaft) * mix(vec3(.030, .040, .038), vec3(.55, .50, .30), uLight);
  return damp(light, dir, far, vec3(.004, .008, .009), vec3(.42, .46, .34));
}
`;

export const load = loadPlate("jungle", {
  shader: WOODS + shader,
  drift: [0.045, 0.06, 0.02],
});
