/* A beach from straight above, the Philippines, with the shadows of palms that stand outside the picture: a bright morning,
 * and the low sun of the evening from the other side (scripts/dev/palm-beach-scene.py). The water is a real film at its own
 * speed, shown as far as it runs up the sand (scripts/dev/palm-beach-film.py; lib/places/loop.ts plays it): one wave every
 * 11.6 seconds, an open shore. The wind: light, 2 to 3 m/s, from the left. Here are the shadows of the crowns in it. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) { return at; }
// how light the sand is around a point, over a hand's breadth or two: its shade, without its prints
vec3 around(vec2 at) {
  vec3 all = vec3(0.);
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.0472 + .4;
    vec3 c = mix(texture(uNight, at + vec2(cos(a), sin(a) * 1.6) * .0022).rgb, texture(uDay, at + vec2(cos(a), sin(a) * 1.6) * .0022).rgb, uLight);
    all += c * c;
  }
  return all / 6. + .002;
}
// The shadows of heavy crowns go over and back in four to five seconds, their leaves in their own time on top of that. The
// shade alone moves: every grain of the sand stays where it is
vec3 swaying(vec2 at) {
  float gust = .45 + noise(vec2(at.x * .5 - uTime * .030, at.y * .4 + uTime * .006));
  float sway = sin(uTime * 1.35 + at.x * 5.) * .6 + sin(uTime * .87 + at.y * 7. + 1.3) * .4;
  float leaf = sin(uTime * 2.6 + at.x * 61. + at.y * 47.) * .5 + sin(uTime * 3.7 + at.x * 113. - at.y * 71.) * .3;
  // most at the crown, which lies higher up the picture, and hardly at all where the stem comes in below
  gust *= smoothstep(1.02, .74, at.y) * mix(1.7, 1., uLight);
  vec2 by = gust * vec2(sway * .0027 + leaf * .0010, sway * .0009 + leaf * .0011);
  return clamp(around(at + by) / around(at), .6, 1.5);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec2 ground = dir.xy * far;
  float dry = (1. - smoothstep(.02, .5, mask(at))) * smoothstep(.52, .62, at.y);
  if (dry > 0.) light *= mix(vec3(1.), swaying(at), dry);
  // by day the shade of small clouds slides over sand and water, both at once
  float shade = noise(ground / 260. - vec2(uTime * .0100, uTime * .0012)) * .8 + noise(ground / 150. - vec2(uTime * .0173, uTime * .0021) + .37) * .2;
  light *= 1. - .30 * uLight * smoothstep(.40, .74, shade);
  float water = mask(at), grey = dot(light, vec3(.2126, .7152, .0722));
  // the camera is fond of turquoise, and of orange sand
  return mix(light, vec3(grey), mix(mix(.34, .30, uLight), mix(.30, .32, uLight), water));
}
`;

export const load = loadPlate("palm-beach", { shader, drift: [0.7, 0.45, 0.4] });
