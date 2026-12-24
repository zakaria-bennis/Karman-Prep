/* A lowland rainforest: beams of sun or of the moon among palms, lianas and leaves as long as a man (scripts/dev/jungle-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return breeze(at, mask(at));
}
// three fireflies far in by night, each with a slow light of its own
vec3 glowing(vec2 at, float far) {
  float sum = 0.;
  for (int i = 0; i < 3; i++) {
    float n = float(i), a = fract(n * .618 + .33);
    vec2 p = vec2(.43 + .17 * a + .020 * sin(uTime * .11 + n * 1.9) + .007 * sin(uTime * .37 + n * 4.),
                  .52 + .05 * fract(n * .755) + .015 * sin(uTime * .17 + n * 2.7) + .005 * sin(uTime * .43 + n));
    vec2 d = (at - p) * vec2(uPlate.x / uPlate.y, 1.);
    float r = dot(d, d) / .0000040;
    sum += (exp(-r) + .10 * exp(-r / 14.)) * smoothstep(.35, 1., sin(uTime * mix(.45, .75, a) + n * 2.4 + 1.2));
  }
  return vec3(.50, .60, .13) * .5 * sum * smoothstep(9., 13., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // warm wet air: mist wanders through it, and the beams breathe
  float deep = smoothstep(7., 45., min(far, 130.));
  float shaft = beams(at, vec2(.02, -.70));
  float mist = wandering(dir, min(far, 130.));
  light *= 1. + deep * (shaft - .30) * .9;
  light += mix(vec3(.0110, .0165, .0190), vec3(.28, .26, .15), uLight) * (deep * shaft * .30 + mist * .50);
  light = calm(opened(wander(light, at, dir, .55, .4) * mix(1., 1.5, uLight), 1.0), .60, .70);
  // the wet air of the clearing gives light of its own. It begins some metres back: what is near stays dark in its gaps
  vec2 off = (at - vec2(.52, .50)) * vec2(1.9, 1.7);
  light += uLight * vec3(.0288, .0345, .0238) * exp(-dot(off, off) * 1.6) * mix(.25, 1., smoothstep(4., 11., min(far, 130.)));
  // by night a little moonlight finds the wet leaves low on the left
  vec2 low = (at - vec2(.17, .72)) * vec2(2.6, 2.9);
  light *= 1. + (1. - uLight) * 1.1 * exp(-dot(low, low));
  light += motes(at, far) * smoothstep(.05, .45, shaft) * mix(vec3(.030, .040, .038), vec3(.55, .50, .30), uLight);
  light += glowing(at, far) * (1. - uLight);
  return damp(light, dir, far, vec3(.004, .008, .009), vec3(.42, .46, .34));
}
`;

export const load = loadPlate("jungle", {
  shader: WOODS + shader,
  drift: [0.045, 0.06, 0.02],
});
