/* Scanned sea cliffs one behind another, seen from a grassy clifftop (scripts/dev/coast-scene.py). Here are
 * the heave of the sea, the wind in the near grass, the air, and cloud shadow. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // only the grass at the camera's feet: gusts cross it, and its tips move more than its roots
  float near = smoothstep(16., 7., far) * smoothstep(1.02, .74, at.y);
  // and the sea: every length of wave goes by at its own speed, the near ones seen moving most
  float water = mask(at) * (1. - near) * smoothstep(.36, .60, at.y);
  vec3 to = look(at);
  vec2 on = to.xy / max(-to.z, .01) * uEye;
  float a = noise(on / vec2(150., 60.) + vec2(uTime * .012, uTime * .021)), b = noise(on / vec2(64., 26.) + vec2(-uTime * .019, uTime * .034));
  vec2 swell = water * vec2((a - b) * .0014, (a + b - 1.) * .0052);
  float gust = noise(vec2(uTime * .021 - at.x * .35, uTime * .006)) - .5;
  float flick = sin(uTime * 1.5 + at.x * 38. + gust * 9.) * .3 + sin(uTime * 2.3 + at.x * 71.) * .14;
  return at + swell + near * vec2(gust * .0100 + flick * .0011 * (.4 + abs(gust) * 2.), abs(gust) * .0012);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light *= mix(.93, 1., uLight); // or the words are hard to read on its moonlit sky
  if (far > 50000.) return light;
  float water = mask(at);
  // the shadows of clouds nobody sees pass over the land, very slowly
  vec2 ground = dir.xy * far;
  float shade = smoothstep(.40, .66, noise(ground / 1900. + vec2(uTime * .0011, uTime * .0004)));
  light *= 1. - .22 * shade * (1. - water) * uLight * smoothstep(30., 120., far);
  // breaths of wind darken and lighten the sea as they cross it
  float breath = noise(ground / vec2(420., 170.) + vec2(uTime * .0032, -uTime * .0041)) - .5;
  light *= 1. + water * breath * .24 * smoothstep(20., 90., far);
  float sun = exp(-pow((dir.x / dir.y + .20) / .34, 2.));
  vec3 night = mix(vec3(.13, .085, .12), vec3(.42, .22, .10), sun);
  return airlight(light, dir, min(far, 12000.), mix(60000., 42000., uLight), mix(night, vec3(.62, .72, .80), uLight));
}
`;

export const load = loadPlate("coast", { shader, drift: [0.022, 0.016, 0.01] });
