/* High green cliffs over the sea, from the path along their edge: a bright morning with clouds going by, and the last
 * of the blue hour with a band of light on the horizon (scripts/dev/green-headland-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  SHADE +
  /* glsl */ `
const float SEA = 130.; // metres from the path down to the water
// where on the water a line of sight falls, and how surely it is water: mask() is 1 there
float texelFar(vec2 at) { return NEAR * exp(texture(uDepth, at).r * log(FAR / NEAR)); }
vec2 onSea(vec3 dir) { return dir.xy / max(-dir.z, .004) * SEA; }
vec2 stir(vec2 at, float far) {
  vec2 by = at + skyDrift(at, .0060) + wind(at, far, 60., .0034);
  float water = mask(at);
  if (water < .02) return by;
  // the swell goes on coming in: the picture of the water rides up and down with it, less the farther it is
  vec2 p = onSea(normalize(look(at)));
  float size = .0026 / (1. + far / 420.);
  float a = sin(dot(p, vec2(-.0395, .0445)) - uTime * .72 + noise(p / 900.) * 9.);
  float b = noise(p / 74. + vec2(uTime * .021, -uTime * .024)) - .5;
  float c = noise(p / 23. + vec2(-uTime * .033, -uTime * .041)) - .5;
  vec2 off = vec2(b * .9 + c * .8, a * .42 + b + c) * size;
  return by + off * water * mask(at + off * 2.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float open = isSky(far), water = mask(at), land = 1. - smoothstep(50000., 58000., far);
  vec2 p = onSea(dir);
  // the picture's own distances go in steps, which would show on open water: there it is known exactly
  if (water > .5) far = min(SEA / max(-dir.z, .004), 40000.);
  light = lifted(light, .45 * (1. - water));
  light *= mix(1., mix(.70, 1.05, cloudShade(dir, far, 2600.)), smoothstep(120., 700., far) * uLight * (1. - open));
  // foam washes in and draws back; breezes wander over the open water
  float white = smoothstep(.10, .34, min(light.r, light.b) / mix(.62, 1., uLight)) * water * smoothstep(2600., 1200., far);
  light *= 1. + white * .22 * sin(dot(p, vec2(-.030, .034)) - uTime * .72 + noise(p / 160.) * 8.);
  light *= 1. + (1. - white) * water * .20 * (noise(p / vec2(900., 1500.) + vec2(uTime * .0034, -uTime * .0022)) - .5) * 2.;
  // the blue hour: a band of light low over the sea, deep blue above it, and all of it on the water and the grass
  float up = clamp(dir.z / .34, 0., 1.), right = smoothstep(-.35, .55, dir.x);
  vec3 band = mix(vec3(.125, .118, .150), vec3(.250, .165, .125), right);
  vec3 dusk = mix(band, vec3(.052, .074, .130), smoothstep(.0, .30, up));
  dusk = mix(dusk, vec3(.016, .029, .068), smoothstep(.18, 1., up));
  // the land's edge was drawn against a brighter sky: it may not shine against this one
  float rim = 0.;
  for (int i = -2; i <= 2; i++) rim = max(rim, isSky(texelFar(at + vec2(float(i) * .0012, -.0040 + .0009 * abs(float(i))))));
  if (uLight < 1.) light = mix(light, min(light, dusk * .7), rim * (1. - open) * (1. - uLight));
  float lum = dot(light, vec3(.3, .5, .2));
  vec3 dim = mix(light, vec3(lum), .35) * vec3(.62, .80, 1.22);
  light = mix(mix(dim, dusk, open), light, uLight);
  float air = airOver(far, mix(.000036, .000024, uLight), 40000.) * land;
  return mix(light, mix(band * .92, vec3(.60, .70, .82), uLight), air);
}
`;

export const load = loadPlate("green-headland", { shader, drift: [0.05, 0.05, 0.02] });
