/* Orange poppies over whole hills in the Antelope Valley, open by day and closed at dusk (scripts/dev/poppies-scene.py).
   Wind: gentle, 3 to 4 m/s, to the right with the clouds, by day and at dusk: it runs through the flowers in waves. The
   bare soil between them lies still. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// 1 where a plant stands, told by its colour, 0 on bare soil; farther off the flowers close over it
float grown(vec2 at, float far) {
  vec3 c = mix(textureLod(uNight, at, 0.).rgb, textureLod(uDay, at, 0.).rgb, step(.5, uLight));
  float leaf = smoothstep(.0, .10, c.g / (c.r + .004) - mix(.86, .90, uLight));
  float petal = smoothstep(.52, .70, (c.r - c.b) / (c.r + c.b + .004));
  float violet = smoothstep(.10, .25, (c.b - c.g) / (c.b + c.g + .004));
  return max(max(leaf, max(petal, violet)), smoothstep(16., 30., far));
}
// how much the wind moves a point: eased over the edges of the plants, or a petal before bare soil would tear apart
float loose(vec2 at, float far) {
  if (far > 30.) return 1.;
  float sum = grown(at, far);
  for (int i = 1; i < 16; i++) {
    float a = float(i) * 2.39996, r = .0022 * sqrt(float(i));
    sum += grown(at + vec2(cos(a), sin(a) * 1.6) * r, far);
  }
  return sum / 16.;
}
// a lean when a gust comes by, and a nod about once a second; the same sway looks smaller the farther off it is
vec2 stir(vec2 at, float far) {
  if (far > 60.) return at;
  float nod = sin(uTime * 6.3 - windward() * at.x * 50. + noise(at * 3.) * 9.) * (.4 + noise(vec2(at.x * .8 - windward() * uTime * .06, at.y)));
  vec2 lean = (breeze(at, far, 60.) - at) * 1.8 + vec2(nod * .0009, 0.) * smoothstep(60., 20., far);
  return at + lean * loose(at, far) * min(1., 14. / far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 9.) * .30 * uLight * smoothstep(20., 120., far);
  // where a gust passes, a field of flowers turns its paler side
  float wave = noise(vec2(p.x - windward() * uTime * 3.2, p.y * .8) * .012) * .6 + noise(vec2(p.x - windward() * uTime * 3.6, p.y) * .034) * .4;
  light *= 1. + land * grown(at, far) * (smoothstep(.46, .72, wave) - .3) * .13 * smoothstep(6., 30., far) * smoothstep(900., 300., far);
  // the hills carry scrub and thin places that no survey keeps
  float hills = land * smoothstep(700., 1500., far);
  float scrub = noise(at * vec2(7., 15.)) * .6 + noise(at * vec2(13., 27.) + .37) * .4;
  light *= 1. + hills * ((scrub - .5) * .9 - .30 * smoothstep(.60, .72, scrub));
  // no field is as loud as its flowers: quieter with distance, and quieter still when the sun is down
  float quiet = mix(mix(.74, .60, hills), mix(.90, .72, hills), uLight);
  light = mix(light, mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, quiet), land);
  // lupines are a dusty violet, never an electric blue
  float violet = land * smoothstep(.12, .40, (light.b - light.g) / (light.r + light.g + light.b + .001));
  light = mix(light, mix(vec3(dot(light, vec3(.2126, .7152, .0722))) * vec3(1.25, .95, 1.35), light, .5), violet);
  // at dusk a petal gives back no more light than falls on it, and never glows
  float petal = land * (1. - hills) * smoothstep(.30, .75, (light.r - light.b) / (light.r + light.b + .001));
  light *= mix(1. - .15 * petal, 1., uLight);
  return desertAir(light, at, dir, mix(60000., 42000., uLight));
}
`;

export const load = loadPlate("poppies", { shader, drift: [0.05, 0.05, 0.02] });
