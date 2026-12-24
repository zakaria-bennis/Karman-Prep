/* A lowland rainforest in Borneo: beams of sun among palms, lianas and great leaves, and at dusk rain (scripts/dev/jungle-scene.py).
   Wind: none to speak of, under 1 m/s, from the left: leaves tremble, mist slides, rain falls almost straight; trunks stand still. */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return breeze(at, mask(at));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // warm wet air: mist wanders through it, and by day the beams breathe
  float deep = smoothstep(7., 45., min(far, 130.));
  float shaft = beams(at, vec2(.02, -.70)) * uLight;
  float mist = wandering(dir, min(far, 130.));
  light *= 1. + deep * (shaft - .30) * .9 * uLight;
  light += mix(vec3(.0100, .0150, .0125), vec3(.28, .26, .15), uLight) * (deep * shaft * .30 + mist * .50);
  // shade is opened where words stand, and stays deep toward the edges
  vec2 aside = (at - vec2(.5, .56)) * vec2(1.7, 1.9);
  float middle = exp(-dot(aside, aside) * dot(aside, aside) * 1.4);
  light = calm(opened(wander(light, at, dir, .55, .4 * uLight) * mix(1., mix(1.22, 1.85, middle), uLight), mix(.15, 1., middle)), mix(.55, .68, uLight), .74);
  // red flowers in shade are duller than the camera would have them
  float red = smoothstep(.45, .85, 1. - max(light.g, light.b) / max(light.r, .0001));
  light = mix(light, vec3(dot(light, vec3(.2126, .7152, .0722))), red * mix(.42, .22, uLight));
  // the wet air of the clearing gives light of its own. It begins some metres back: what is near stays dark in its gaps
  vec2 off = (at - vec2(.52, .50)) * vec2(1.9, 1.7);
  light += uLight * vec3(.0290, .0340, .0240) * exp(-dot(off, off) * 1.6) * mix(.25, 1., smoothstep(4., 11., min(far, 130.)));
  light += motes(at, far) * smoothstep(.05, .45, shaft) * vec3(.55, .50, .30) * uLight;
  light = mix(veil(light, min(far, 130.), 85., vec3(.030, .042, .034)), light, uLight);
  // at dusk it rains: the crowns above hold some of it back
  if (uLight < .99) light = rain(light, at, min(far, 130.), vec3(.060, .078, .068) * (1. - uLight), .05, 1.);
  return damp(light, dir, far, vec3(.006, .010, .008), vec3(.42, .46, .34));
}
`;

export const load = loadPlate("jungle", {
  shader: WOODS + shader,
  drift: [0.045, 0.06, 0.02],
});
