/* A red river parting round mangrove islands on its way to a green bay, from an aeroplane: cloud shadows wander over it
 * by day, and by night its arms hold the last light (scripts/dev/red-delta-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sun = smoothstep(.55, -.55, dir.x);
  vec3 air = mix(mix(vec3(.105, .088, .125), vec3(.42, .205, .125), sun), vec3(.50, .57, .62), uLight);
  // a pale band where the bay meets the sky
  if (isSky(far) > .5) return mix(light, air * 1.1, exp(-max(dir.z, 0.) * 22.) * .9);
  // all of it is flat, and its distance known better than the picture's own depth has it
  float flat_ = min(uEye / max(-dir.z, .004), 60000.);
  far = mix(far, flat_, smoothstep(.07, .035, abs(far / flat_ - 1.)));
  light *= mix(1., mix(.60, 1.05, cloudShade(dir, far, 5200.)), smoothstep(1500., 3500., far) * mix(.35, 1., uLight));
  light = calmed(light, .42); // the camera is fond of red
  // breezes: the water is smooth here and ruffled there, and it changes
  vec2 p = dir.xy * far;
  float water = smoothstep(.02, .06, mask(at));
  light *= 1. + smoothstep(22000., 7000., far) * water * mix(.50, .36, uLight) * (noise(p / vec2(4700., 9100.) + vec2(uTime * .0011, -uTime * .0005)) * .5 + noise(p / vec2(1900., 3700.) + vec2(uTime * .0027, -uTime * .0012)) * .3 + noise(p / vec2(620., 1300.) + vec2(uTime * .0082, -uTime * .0034)) * .2 * smoothstep(3000., 900., far) - .5 + .1 * smoothstep(900., 3000., far));
  light = airlight(light, dir, far, mix(100000., 120000., uLight), air);
  return mix(light, air * 1.1, smoothstep(18000., 52000., far) * .9);
}
`;

export const load = loadPlate("red-delta", { shader, drift: [7, 5.5, 2] });
