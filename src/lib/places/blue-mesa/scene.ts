/* The blue mesa (scripts/dev/blue-mesa-scene.py): the shadows of clouds go over the banded hills, the dry grass moves,
 * and in the evening a little haze gathers in the washes. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  float leaf = smoothstep(.08, .36, mask(at));
  float gust = noise(vec2(uTime * .015, uTime * .006) + at * .3) - .5;
  return at + leaf / (1. + far * .05) * vec2(gust * .0100 + sin(uTime * 1.4 + at.x * 60. + at.y * 31.) * .0006, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 40000.) return light;
  // laid on one level sheet: the depth picture goes in steps
  vec2 sheet = dir.xy * mix(min(soft(at), 4000.), 6. / max(-dir.z, .012), step(.03, -dir.z));
  float cloud = noise(sheet / 1500. + vec2(.62 + uTime * .0042, uTime * .0016)) * .75
    + noise(sheet / 520. + vec2(uTime * .0088, .3)) * .35 - .555;
  float shade = smoothstep(-.03, .15, cloud) * smoothstep(8., 60., far);
  light *= mix(vec3(1.), vec3(.60, .64, .74), shade * uLight);
  vec3 glow = mix(vec3(.082, .064, .098), vec3(.40, .50, .66), uLight);
  light = airlight(light, dir, far, mix(26000., 42000., uLight), glow);
  // haze in the washes at dusk, drawn along them
  vec2 m = dir.xz * vec2(1., 2.6);
  float mist = noise(m * .55 + vec2(uTime * .0038, uTime * .0007)) * .6 + noise(m * 1.5 + vec2(uTime * .0083, .2)) * .4;
  float low = smoothstep(6., -16., dir.z * soft(at) + 8.) * smoothstep(60., 200., far);
  return mix(light, glow * 1.5, low * smoothstep(.36, .72, mist) * mix(.55, .06, uLight));
}
`;

export const load = loadPlate("blue-mesa", { shader, drift: [0.22, 0.22, 0.09] });
