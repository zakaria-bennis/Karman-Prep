/* A beach from straight above, the Philippines, with the shadows of palms that stand outside the picture: a bright morning,
 * and the low sun of the evening from the other side (scripts/dev/palm-beach-scene.py). The water is a real film at its own
 * speed, shown as far as it runs up the sand (scripts/dev/palm-beach-film.py; lib/places/loop.ts plays it): one wave every
 * 11.6 seconds, an open shore. The wind: light, 2 to 3 m/s, from the left. Here are the shadows of the crowns in it. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the shadows of heavy crowns go over and back in four to five seconds, their leaves in their own time on top of that.
  // Only the shade moves: where the sand is in the sun there is nothing to see of it
  vec3 seen = mix(texture(uNight, at).rgb, texture(uDay, at).rgb, uLight);
  float shade = smoothstep(.52, .30, dot(seen, vec3(.3, .6, .1))) * (1. - mask(at)) * smoothstep(.60, .66, at.y);
  float gust = noise(vec2(at.x * .5 - uTime * .030, at.y * .4 + uTime * .006));
  float sway = sin(uTime * 1.35 + at.x * 5.) * .6 + sin(uTime * .87 + at.y * 7. + 1.3) * .4;
  float leaf = sin(uTime * 2.6 + at.x * 61. + at.y * 47.) * .5 + sin(uTime * 3.7 + at.x * 113. - at.y * 71.) * .3;
  return at + shade * (.35 + gust) * vec2(sway * .0020 + leaf * .0006, sway * .0006 + leaf * .0007);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec2 ground = dir.xy * far;
  // by day the shade of small clouds slides over sand and water
  float shade = noise(ground / 230. - vec2(uTime * .0105, uTime * .0020)) * .7 + noise(ground / 84. - vec2(uTime * .0290, uTime * .0060)) * .3;
  light *= 1. - .30 * uLight * smoothstep(.48, .70, shade);
  float water = mask(at), grey = dot(light, vec3(.2126, .7152, .0722));
  // the camera is fond of turquoise, and of green leaves
  return mix(light, vec3(grey), mix(mix(.34, .30, uLight), mix(.30, .32, uLight), water));
}
`;

export const load = loadPlate("palm-beach", { shader, drift: [0.7, 0.45, 0.4] });
