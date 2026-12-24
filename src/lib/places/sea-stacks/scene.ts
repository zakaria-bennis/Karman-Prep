/* Tall rocks in the sea off a wild beach and their mirror on the wet sand (scripts/dev/sea-stacks-scene.py). The waves
 * are real ones, filmed, and laid into this sea (scripts/dev/sea-stacks-film.py); the mask is where the film shows. Here
 * are the shiver of the mirror on the sand, the wind in the firs, and the sea air between the rocks. */
import { eveningOf } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 onSand(vec2 at) {
  vec3 to = look(at);
  return to.xy / max(-to.z, .002) * uEye;
}
vec2 stir(vec2 at, float far) {
  // the film of water on the sand, below the last wave: slow soft ripples, none where the picture ends
  float wet = smoothstep(.72, .78, at.y) * smoothstep(1., .93, at.y);
  vec2 on = onSand(at);
  float a = noise(on / vec2(21., 8.) + vec2(uTime * .0074, uTime * .0112)), b = noise(on / vec2(11., 4.6) - vec2(uTime * .0102, uTime * .0093));
  // gusts lean the firs on top of the rocks
  float high = smoothstep(.50, .46, at.y) * smoothstep(900., 120., far);
  float gust = noise(vec2(uTime * .017 + at.x * .3, uTime * .005)) - .5;
  return at + wet * vec2((a - b) * .0009, (a + b - 1.) * .0034) + high * vec2(gust * .0007 + sin(uTime * 1.3 + at.x * 80.) * .00012, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  // sea air: it thickens and thins as it passes between the rocks
  float roll = noise(vec2(at.x * .42 + uTime * .0016, .3 + log(far) * .21 + uTime * .0005));
  float clear = mix(26000., 15000., smoothstep(.25, .75, roll));
  return airlight(light, dir, min(far, 9000.), clear, mix(vec3(.020, .032, .050), vec3(.56, .62, .66), uLight));
}
`;

const EVENING = eveningOf({
  band: [0.24, 0.12, 0.06],
  above: [0.036, 0.034, 0.05],
  at: 0,
  thick: 0.075,
  high: 0.35,
  side: 0.05,
  land: [0.34, 0.3, 0.34],
  own: 0.4,
  snow: [0, 0, 0],
  water: 0.8,
  where: "level",
  filmed: true,
});

export const load = loadPlate("sea-stacks", {
  shader: shader + EVENING,
  drift: [0.09, 0.08, 0.03],
});
