/* A bay with a curved sand shore, at sunrise and by night (scripts/dev/glow-lagoon-scene.py). The water is real, filmed,
 * and by night the living light wakes where that same water breaks (scripts/dev/glow-lagoon-film.py; lib/places/loop.ts
 * plays it). Here are the breath of air in the shore trees and the sea air over the bay. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the trees on the bank lean a little when a breeze passes
  float trees = smoothstep(26., 40., far) * smoothstep(200., 80., far) * (1. - mask(at)) * smoothstep(.60, .74, at.x)
              * smoothstep(.47, .40, at.y);
  float gust = noise(vec2(uTime * .017 - at.x * .3, uTime * .005)) - .5;
  return at + trees * vec2(gust * .0016 + sin(uTime * 1.2 + at.x * 60.) * .00025, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 40000.) return light;
  // the mist of the early morning lies on the bay: it thins upwards, and wanders
  float drift = noise(vec2(at.x * .6 + uTime * .0012, .3 + log(far) * .25 - uTime * .0005));
  float high = max(uEye + dir.z * far, 0.);
  float clear = mix(mix(9000., 5200., drift), mix(3000., 1500., drift), uLight) * (1. + high / 26.);
  float side = smoothstep(-.6, .6, dir.x);
  return airlight(light, dir, min(far, 9000.), clear, mix(vec3(.012, .020, .032), mix(vec3(.66, .63, .64), vec3(.60, .60, .66), side), uLight));
}
`;

export const load = loadPlate("glow-lagoon", { shader, drift: [0.09, 0.08, 0.03] });
