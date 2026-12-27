/* A beech wood in May, its floor violet with bluebells, on a soft morning with mist between the trunks, and before the sun is
   up (scripts/dev/bluebell-wood-scene.py).
   Wind: light, 2 m/s, from the left: leaves tremble, flowers nod, mist slides; trunks stand still. */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return breeze(at, mask(at));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float off = min(far, 160.);
  // the bells lean from blue to the violet they have
  float bells = smoothstep(.30, .65, 1. - max(light.g, light.r) / max(light.b, .0001));
  light = mix(light, vec3(light.b * .52, light.g * .95 + light.b * .10, light.b * .86), bells * .8);
  light = calm(light, .72, .85);
  // morning mist: it begins some metres back, in thin sheets that slide between the trunks
  float sheets = wandering(dir, off);
  light += mix(vec3(.0060, .0045, .0082), vec3(.11, .115, .11), uLight) * smoothstep(10., 70., off) * sheets * .6;
  float lies = max(off - 7., 0.) * (1. + 1.6 * sheets), beyond = smoothstep(150., 900., far);
  float open = beyond * smoothstep(.04, .22, dir.z);
  lies += 400. * beyond; // where the wood ends the mist goes on
  vec3 day = mix(veil(light, lies, 82., vec3(.47, .50, .485)), light, .7 * open);
  light = mix(mix(veil(light, lies, 60., vec3(.036, .029, .050)), light * .42, open), day, uLight);
  return damp(light, dir, far, vec3(.004, .0035, .006), vec3(.08, .09, .085));
}
`;

export const load = loadPlate("bluebell-wood", {
  shader: WOODS + shader,
  drift: [0.05, 0.07, 0.03],
});
