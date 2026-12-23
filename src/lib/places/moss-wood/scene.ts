/* An old wood all under moss, in the still light after rain or under the moon (scripts/dev/moss-wood-scene.py). */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // only leaves and ferns move, never wood or stone (scripts/dev/woods-leaves.py)
  float gust = noise(vec2(uTime * .011, uTime * .003) + at * .35) - .5;
  return at + mask(at) * vec2(gust * .0030 + sin(uTime * .9 + at.x * 38.) * .0003, sin(uTime * .8 + at.x * 51.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // moonlight has one color
  light = mix(mix(light, dot(light, vec3(.25, .5, .25)) * vec3(.62, .92, 1.42), .8), light, uLight);
  // mist drifts low between the far trunks, and the light over the moss brightens and dims as cloud goes by
  float deep = smoothstep(14., 70., far);
  float low = smoothstep(.12, .42, at.y) * smoothstep(.80, .50, at.y);
  float drift = noise(at * vec2(.55, 1.3) + vec2(uTime * .0032, uTime * .0004)) - .5
              + (noise(at * vec2(1.5, 2.4) - vec2(uTime * .0044, 0.)) - .5) * .5;
  vec3 air = mix(vec3(.022, .034, .054), vec3(.34, .37, .31), uLight);
  light = mix(light, air * 1.25, clamp(deep * low * (.16 + drift * .55), 0., .5));
  // the air after rain is clear close by: darks deeper, lights as they are
  float much = dot(light, vec3(.33));
  light *= clamp(pow(much / mix(.16, .40, uLight), mix(.55, .62, uLight)), .30, 1.15) * mix(.72, .98, uLight);
  float cloud = noise(vec2(uTime * .0016, .3) + at * .22) - .5;
  return light * (1. + cloud * .45 * (1. - deep * .5));
}
`;

export const load = loadPlate("moss-wood", { shader, drift: [0.02, 0.03, 0.01] });
