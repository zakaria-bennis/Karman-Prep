/* A palm beach from straight above, the Philippines: a bright morning, and the last low sun along the sand
 * (scripts/dev/palm-beach-scene.py). The water is a real film at its own speed, shown as far as it runs up the sand
 * (scripts/dev/palm-beach-film.py; lib/places/loop.ts plays it): one wave every 11.6 seconds, an open shore.
 * The wind: light, 2 to 3 m/s, from the left. Here are the crowns in it, and the shade of small clouds. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
// what stands high above the sand: the crowns, and not their own shadows
float crown(float far) { return smoothstep(59.5, 55., far); }
vec2 stir(vec2 at, float far) {
  float high = crown(far) * (1. - mask(at));
  if (high < .01) return at;
  // a heavy crown goes over and back in four to five seconds; each leaf nods in its own time on top of that
  float gust = noise(vec2(at.x * .5 - uTime * .030, at.y * .4 + uTime * .006));
  float sway = sin(uTime * 1.35 + at.x * 5.) * .6 + sin(uTime * .87 + at.y * 7. + 1.3) * .4;
  float leaf = sin(uTime * 2.6 + at.x * 61. + at.y * 47.) * .5 + sin(uTime * 3.7 + at.x * 113. - at.y * 71.) * .3;
  return at + high * (.35 + gust) * vec2(sway * .0021 + leaf * .0007, sway * .0007 + leaf * .0008);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec2 ground = dir.xy * far;
  // the shade of small clouds slides over sand and water
  float shade = noise(ground / 230. - vec2(uTime * .0105, uTime * .0020)) * .7 + noise(ground / 84. - vec2(uTime * .0290, uTime * .0060)) * .3;
  light *= 1. - mix(.16, .30, uLight) * smoothstep(.48, .70, shade);
  float water = mask(at), grey = dot(light, vec3(.2126, .7152, .0722));
  // the camera is fond of turquoise, and of green leaves
  return mix(light, vec3(grey), mix(mix(.34, .30, uLight), mix(.30, .32, uLight), water));
}
`;

export const load = loadPlate("palm-beach", { shader, drift: [0.7, 0.45, 0.4] });
