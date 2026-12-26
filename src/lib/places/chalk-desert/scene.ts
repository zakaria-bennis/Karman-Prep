/* The white desert near Farafra, western Egypt, from a rise of chalk (scripts/dev/chalk-desert-scene.py). Wind: fresh, 9 m/s, from
   the left, to where the clouds go. High cloud sails over it; ochre sand runs before the wind over the pavement, never higher than a
   knee; by day thin shadows of the cirrus cross the plain. Nothing grows here: rock and floor lie still. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return at; }
// how much of a point is sky: along the skyline it is a mixture, and there the sailing sky would stop in hard steps
float open(vec2 at) {
  vec2 one = 1. / vec2(textureSize(uDepth, 0));
  float sum = 0.;
  for (int i = 0; i < 9; i++) sum += skyAt(at + vec2(i % 3 - 1, i / 3 - 1) * one) / 9.;
  return sum;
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
  float share, near = exact(at, share);
  if (near > 700. && share > .6) near = mix(near, smoothFar(at), smoothstep(700., 1500., near)); // the kept distances go in steps
  // the plain is level: what runs over it is laid on that level, not on the kept distances
  float reach = min(uEye / max(-dir.z, .0012), 9000.);
  vec2 p = ground(dir, reach, .35);
  if (uLight > 0.) {
    vec2 q = p - vec2(windward() * 9. * uTime, 0.);
    float thin = smoothstep(.40, .66, noise(q * vec2(.0011, .0021)) * .7 + noise(q * vec2(.0037, .0061)) * .3);
    light *= 1. + uLight * smoothstep(30., 160., near) * smoothstep(7000., 2500., near) * (.05 - .24 * thin);
  }
  float low = 1. - smoothstep(.35, 1.1, tall(at)); // over the floor, never up a rock
  float veil = running(vec2(p.x * windward(), p.y), reach) * low * smoothstep(2200., 700., reach);
  float level = dot(light, vec3(.3, .5, .2));
  // sand in the air is the colour of the sand below it, a little brighter than that sand and duller than sunlit chalk
  vec3 dust = mix(vec3(level) * vec3(1.22, 1.08, 1.06) + vec3(.036, .027, .026), vec3(level * .72 + .16) * vec3(1.20, .98, .72), uLight);
  light = mix(light, dust, veil * mix(.85, .62, uLight));
  vec3 glow = mix(vec3(.105, .085, .120), vec3(.56, .53, .52), uLight);
  return mix(light, airlight(light, dir, near, mix(38000., 42000., uLight), glow), share);
}
`;

export const load = loadPlate("chalk-desert", { shader, drift: [0.45, 0.35, 0.15] });
