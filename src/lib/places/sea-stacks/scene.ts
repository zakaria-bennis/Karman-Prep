/* Tall rocks in the sea off a wild beach, their mirror on the wet sand, and sea haze passing between them
 * (scripts/dev/sea-stacks-scene.py). The mask is 1 on the sea and one half on the film of water over the sand. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) {
  float wet = mask(at), sea = smoothstep(.72, .9, wet), film = smoothstep(.12, .4, wet) * (1. - sea);
  if (wet < .02) return at;
  float deep = log(far);
  // the swell lifts and draws back the lines of surf, each at its own beat, less the further out
  float beat = sin(deep * 5.2 + at.x * 2.3 + uTime * .42) + .5 * sin(deep * 8.7 - at.x * 3.1 + uTime * .67);
  vec2 by = vec2(0., beat * .0021 * smoothstep(400., 18., far)) * sea;
  // small ripples in the water, and slower, softer ones in the mirror on the sand
  vec2 p = vec2((at.x - .5) * 5.2, deep * 1.7);
  float a = noise(p + vec2(uTime * .006, uTime * .021)) - .5, b = noise(p * vec2(2.2, 2.9) - vec2(uTime * .011, -uTime * .033)) - .5;
  by += vec2((a + b) * .0016, (a - b) * .0022) * sea * smoothstep(300., 14., far);
  by += vec2(b * .0030, a * .0042) * film;
  return at + by * smoothstep(.1, .4, mask(at + by));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float side = dir.x / dir.y, land, there = exact(at, land);
  float sun = exp(-pow((side + .62) / .62, 2.));
  // haze lies on the water: thickest at the foot of the rocks, thinner toward their tops, and it wanders between them
  float high = max(uEye + dir.z * min(there, 9000.), 0.);
  float roll = noise(vec2(at.x * .42 - uTime * .0016, .3 + log(there) * .21 + uTime * .0005)) * .65
             + noise(vec2(at.x * 1.1 - uTime * .0034, .7 + high * .0021)) * .35;
  float thick = .00125 * (.35 + 1.5 * smoothstep(.22, .80, roll)) * (.45 + .9 * exp(-high / 17.));
  vec3 haze = mix(mix(vec3(.030, .044, .070), vec3(.052, .068, .094), sun), mix(vec3(.52, .65, .80), vec3(1.14, .97, .76), sun), uLight);
  light = mix(light, haze, (1. - exp(-there * thick)) * land);
  // the mirror on the sand shows the rocks through that haze too
  float film = smoothstep(.12, .4, mask(at)) * (1. - smoothstep(.72, .9, mask(at)));
  light = mix(light, haze, film * (.10 + .11 * smoothstep(.22, .80, roll)));
  // the same haze seen against the sky, low down
  float low = exp(-max(dir.z, 0.) * 7.5) * (1. - land);
  return mix(light, haze, low * (.35 + .4 * smoothstep(.25, .8, roll)));
}
`;

export const load = loadPlate("sea-stacks", { shader, drift: [0.09, 0.08, 0.03] });
