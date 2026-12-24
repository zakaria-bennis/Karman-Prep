/* The Manu, a brown river in great loops through the rainforest, seen from high above: late sun by day, the last
 * light on the water by night, and mist that drifts over the crowns (scripts/dev/jungle-river-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at;
}
// breath of the forest: white rags that lie in the crowns, drift, and come and go. One sheet, this many metres over the
// ground, which taller trees stand through
float rags(vec3 dir, float far, float high, float seed) {
  float reach = (uEye - high) / max(-dir.z, .004);
  vec2 p = dir.xy * reach / vec2(1000., 1500.) + seed + vec2(uTime * .0034, uTime * .0012);
  float torn = noise(p * 4.1 + vec2(uTime * .0090, 0.)) * .52 + noise(p * 9.7 - vec2(0., uTime * .0125)) * .30 + noise(p * 23.) * .18;
  float where_ = noise(p * .7) * .6 + noise(p * 1.9 + 5.1) * .4;
  float open = smoothstep(-.06, .09, far / reach - 1.);
  return smoothstep(.46, .74, where_) * smoothstep(.36, .72, torn) * open * smoothstep(700., 1700., reach) * smoothstep(14000., 6000., reach);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sun = smoothstep(.50, -.70, dir.x); // it stands ahead on the left: the damp air glows towards it
  vec3 air = mix(mix(vec3(.052, .054, .088), vec3(.250, .122, .080), sun), mix(vec3(.40, .47, .52), vec3(.80, .64, .45), sun), uLight);
  // the air is damp up to a few hundred metres: a pale band along the horizon, and no edge to the world
  float haze = exp(-max(dir.z, 0.) * 17.);
  if (isSky(far) > .5) return mix(light, air * 1.12, haze * .985);
  // the water is flat, and its distance known better than the picture's own depth has it
  float flat_ = uEye / max(-dir.z, .004);
  far = mix(far, flat_, smoothstep(.07, .035, abs(far / flat_ - 1.)));
  light *= mix(1., mix(.60, 1.06, cloudShade(dir, far, 2600.)), smoothstep(300., 1500., far) * mix(.4, 1., uLight));
  // the river runs: smooth water and ruffled water slide down it
  vec2 p = dir.xy * far;
  light *= 1. + mask(at) * .42 * (noise(p / vec2(260., 520.) + vec2(uTime * .0170, -uTime * .0110)) * .6 + noise(p / vec2(90., 170.) + vec2(uTime * .0310, -uTime * .0190)) * .4 - .5);
  light = airlight(light, dir, far, mix(26000., 21000., uLight), air);
  light = mix(light, air * 1.12, smoothstep(9000., 24000., far) * .985);
  float mist = valleyMist(dir, far, 500., 42., 14., .00085, 1300.);
  light = mix(light, air * mix(1.3, 1.25, uLight), mist * .45 * smoothstep(20000., 8000., far)); // none at the horizon: the sky has none
  float torn = 1. - (1. - .55 * rags(dir, far, 20., 3.7)) * (1. - .45 * rags(dir, far, 36., 8.2));
  return mix(light, mix(vec3(.110, .098, .125), air * 1.35, uLight), torn);
}
`;

export const load = loadPlate("jungle-river", { shader, drift: [2.2, 1.8, 0.6] });
