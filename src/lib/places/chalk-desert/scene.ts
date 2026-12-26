/* The white desert near Farafra, western Egypt, from a rise of chalk (scripts/dev/chalk-desert-scene.py). Wind: fresh, 9 m/s, from
   the left, to where the clouds go. High cloud sails over it; ochre sand runs before the wind over the pavement, never higher than a
   knee; by day thin shadows of the cirrus cross the plain. Nothing grows here: rock and floor lie still. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return at; }
// The map (depth.webp, blue): 1 what stands up from the floor and the calm behind it, where no sand runs (scripts/dev/chalk-desert-mask.py).
// how much of a point is sky: along the skyline it is a mixture, and there the sailing sky would stop in hard steps
float open(vec2 at) {
  vec2 one = 1. / vec2(textureSize(uDepth, 0));
  float sum = 0.;
  for (int i = 0; i < 9; i++) sum += skyAt(at + vec2(i % 3 - 1, i / 3 - 1) * one) / 9.;
  return sum;
}
// sand that smokes along the ground: long snakes, seen from seventeen metres up, that come in gusts. p: metres, x with the wind
// five to six metres a second, down there where the wind is slowest
float streams(vec2 p, float reach) {
  float sum = 0.;
  for (int k = 0; k < 2; k++) {
    vec2 q = vec2(p.x - uTime * (4.6 + 1.7 * float(k)) + 71. * float(k), p.y);
    q.y += (noise(q / 420.) - .5) * 14. + (noise(q / 130. + .4) - .5) * 4.;
    float gust = smoothstep(.40, .66, noise(q / vec2(760., 330.) + vec2(uTime * .0012, .3 * float(k))));
    float snake = smoothstep(.46, .78, noise(q / vec2(210., 9.5))), sheet = smoothstep(.42, .74, noise(q / vec2(420., 60.) + .3));
    sum += gust * mix(snake * (.25 + noise(q / vec2(46., 3.1)) * .8 + (noise(q / vec2(9., 1.1)) - .2) * .9), sheet, smoothstep(70., 260., reach)) * (.85 - .25 * float(k));
  }
  return clamp(sum, 0., 1.);
}
vec3 moment(vec3 a, vec3 b) { return mix(b * b * uTopNight, a * a * uTopDay, uLight); }
// what the clouds have changed in the clear sky just off the edge of a rock comes back into the part of the edge that is sky
vec3 edged(vec3 light, vec2 at, float part) {
  vec2 one = 1. / vec2(textureSize(uDepth, 0)), away = vec2(0., -.01);
  for (int i = 0; i < 9; i++) {
    vec2 by = vec2(i % 3 - 1, i / 3 - 1);
    away += by * skyAt(at + by * one);
  }
  vec2 clear = at + normalize(away) * one * 4.;
  if (skyAt(clear) < .99) return light;
  vec3 a = texture(uDay, clear).rgb, b = texture(uNight, clear).rgb;
  vec3 now = moment(clouds(uCloudsDay, uSkyDay, uStripDay, a, clear), clouds(uCloudsNight, uSkyNight, uStripNight, b, clear));
  return max(moment(texture(uDay, at).rgb, texture(uNight, at).rgb) + part * (now - moment(a, b)), 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float part = open(at);
  if (part >= .999) return light;
  if (part > .001) light = edged(light, at, part);
  // the sand keeps its ochre in the blue shade: it is what is neither blue, as the chalk is there, nor lit by the last sun
  float hue = light.r / max(light.b, 1e-4);
  float sand = smoothstep(.80, 1.05, hue) * smoothstep(1.75, 1.35, hue) * (1. - part) * (1. - uLight);
  light *= mix(vec3(1.), vec3(1.09, 1.0, .93), sand);
  float share, near = exact(at, share);
  if (near > 700. && share > .6) near = mix(near, smoothFar(at), smoothstep(700., 1500., near)); // the kept distances go in steps
  // the plain is level: what runs over it is laid on that level, not on the kept distances
  float reach = min(uEye / max(-dir.z, .0012), 9000.);
  vec2 p = ground(dir, reach, .35);
  float high = tall(at);
  if (uLight > 0.) {
    // a rock stands before the plain: the shadow on it is the one over its own foot, not the one far behind it
    vec2 q = mix(p, ground(dir, near, .35), smoothstep(.8, 1.6, high)) - vec2(windward() * 9. * uTime, 0.);
    float thin = smoothstep(.36, .70, noise(q * vec2(.0008, .0013)) * .82 + noise(q * vec2(.0023, .0034)) * .18);
    light *= 1. + uLight * smoothstep(30., 160., near) * smoothstep(7000., 2500., near) * (.06 - .26 * thin);
  }
  float low = 1. - smoothstep(.35, 1.1, high); // over the floor, never up a rock
  float veil = streams(vec2(p.x * windward(), p.y), reach) * low * (1. - mask(at)) * smoothstep(2200., 700., reach);
  float level = dot(light, vec3(.3, .5, .2));
  // sand in the air is the colour of the sand below it, a little brighter than that sand and duller than sunlit chalk
  vec3 dust = mix(vec3(level) * vec3(1.16, 1.08, 1.03) + vec3(.044, .037, .033), vec3(level * 1.2 + .15 * smoothstep(.2, .4, level) - .42 * smoothstep(.45, .8, level)) * vec3(1.16, .98, .76), uLight);
  light = mix(light, dust, veil * mix(.95, .85, uLight));
  vec3 glow = mix(vec3(.078, .082, .104), vec3(.56, .54, .50), uLight);
  return mix(light, airlight(light, dir, near, mix(75000., 62000., uLight), glow), share);
}
`;

export const load = loadPlate("chalk-desert", { shader, drift: [0.45, 0.35, 0.15] });
