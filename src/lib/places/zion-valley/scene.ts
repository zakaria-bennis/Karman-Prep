/* The Virgin River under the towers of Zion (scripts/dev/zion-valley-scene.py): the water runs toward the eye, the
 * cottonwoods stir, and by day cloud shadows cross the cliffs. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
const float WATER = 1296.6;
// the river's middle, as in scripts/dev/zion-valley-scene.py
float middle(float y) {
  float b = max(0., y - 25.);
  return .8 + 2.2 * sin(y / 19. + .4) + .0032 * b * b * exp(-b / 160.);
}
float wet(vec2 at) { return smoothstep(.62, .95, mask(at)); }
// the ripples rise from nothing, so that the first moment is the still picture itself
float rest() { return smoothstep(0., 6., uTime); }
vec2 ripples(vec2 at) {
  vec3 dir = look(at);
  float t = (uEye - WATER) / max(-dir.z, .008);
  vec2 p = vec2(dir.x * t - middle(dir.y * t), dir.y * t), s = vec2(0.);
  float bent = noise(p / 23.) * 26. + noise(p / 7. + .4) * 9.;
  for (int i = 0; i < 6; i++) {
    float n = float(i), size = 1.4 * pow(.72, n), turn = sin(n * 2.4) * .8;
    vec2 k = vec2(sin(turn), cos(turn)) * 6.2832 / size;
    float fast = fract(uTime * (.5 + .28 * sqrt(size)) / size) * 6.2832;
    s += normalize(k) * cos(dot(k, p) + fast + bent * (1. + n * .3)) * exp(-t * .012 / size);
  }
  return s / 2.4;
}
vec2 stir(vec2 at, float far) {
  float w = wet(at);
  if (w > 0.) {
    vec2 s = ripples(at) * w * vec2(.0016, .0020) / (1. + far * .05) * rest();
    return at + s * wet(at + s);
  }
  float leaf = smoothstep(.08, .36, mask(at)), high = clamp(1.1 - at.y, .2, 1.);
  float gust = noise(vec2(uTime * .012, uTime * .005) + at * .2) - .5;
  return at + leaf * high / (1. + far * .018) * vec2(
    gust * .0090 + sin(uTime * 1.2 + at.x * 50. + at.y * 31.) * .0005,
    sin(uTime * .9 + at.x * 63.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = dappled(lifted(light, 1.6), 1.7);
  if (far > 28000.) return light;
  float w = wet(at);
  if (w > 0.) light *= 1. + w * ripples(at).y * .07 * rest() / (1. + far * .012);
  vec2 ground = dir.xy * far;
  float cloud = noise(ground / 9000. + vec2(uTime * .0012, uTime * .0005)) * .8
    + noise(ground / 3300. + vec2(uTime * .0021, .3)) * .35 - .56;
  light *= mix(vec3(1.), vec3(.55, .60, .70), smoothstep(0., .18, cloud) * smoothstep(200., 700., far) * uLight);
  // a leaf's edge against the sky reads as half-way to it: never give that the haze of thirty kilometres
  float air = min(far, 3500.) * mix(.000080, .000050, uLight)
    + under(uEye, uEye + dir.z * far, WATER + 14., 14.) * min(far, 1600.) * mix(.00042, .00010, uLight);
  vec3 veil = mix(vec3(.100, .100, .165), vec3(.66, .74, .82), uLight);
  return mix(veil, light, exp(-air * smoothstep(12., 90., far)));
}
`;

export const load = loadPlate("zion-valley", { shader, drift: [0.12, 0.12, 0.05] });
