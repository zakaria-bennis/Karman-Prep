/* Scanned sea cliffs one behind another, seen from a grassy clifftop (scripts/dev/coast-scene.py). The water is a
 * rendered film of its own (lib/places/loop.ts); here are the wind in the near grass, the air, and cloud shadow. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // only the grass at the camera's feet: gusts cross it, and its tips move more than its roots
  float near = smoothstep(16., 7., far) * smoothstep(1.02, .74, at.y);
  float gust = noise(vec2(uTime * .021 - at.x * .35, uTime * .006)) - .5;
  float flick = sin(uTime * 1.5 + at.x * 38. + gust * 9.) * .3 + sin(uTime * 2.3 + at.x * 71.) * .14;
  return at + near * vec2(gust * .0100 + flick * .0011 * (.4 + abs(gust) * 2.), abs(gust) * .0012);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 40000.) return light;
  float land = 1. - mask(at);
  // the shadows of clouds nobody sees pass over the land, very slowly
  vec2 ground = dir.xy * far;
  float shade = smoothstep(.40, .66, noise(ground / 1900. + vec2(uTime * .0011, uTime * .0004)));
  light *= 1. - .22 * shade * land * uLight * smoothstep(30., 120., far);
  float drift = noise(vec2(at.x * .7 + uTime * .0010, log(far) * .3 - uTime * .0004));
  float haze = 1. - exp(-far * mix(.000100, .000085, uLight) * (.5 + drift));
  float sun = exp(-pow((dir.x / dir.y + .20) / .34, 2.));
  vec3 night = mix(vec3(.11, .075, .115), vec3(.25, .13, .07), sun);
  vec3 day = mix(vec3(.50, .62, .80), vec3(.82, .86, .88), sun);
  return mix(light, mix(night, day, uLight), haze);
}
`;

export const load = loadPlate("coast", { shader, drift: [0.022, 0.016, 0.01] });
