/* A clear river in a gorge, built from scanned cliffs, boulders and plants (scripts/dev/river-scene.py). The water
 * runs toward the eye along the river's own bends, the bushes stir, and thin mist lies on the water at dusk. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
// the river's middle, as in scripts/dev/river-scene.py
float middle(float y) {
  float b = max(0., y - 32.);
  return -.6 + 1.6 * sin(y / 17. + .6) + .0062 * b * b;
}
// the mask: 1 is water, up to .4 is leaves
float wet(vec2 at) { return smoothstep(.62, .95, mask(at)); }
// Where the film of the water does not play, small waves are drawn instead. They rise slowly after the first
// seconds, so that where it does play they were never seen.
float rest() {
  float rise = smoothstep(5., 14., uTime);
#ifdef WATER
  rise *= 1. - mix(uFlow.w, uFlow.y, uLight);
#endif
  return rise;
}
/* The slope of small waves coming down the river, across and along. The film of the water (loop.ts) is the real
 * movement; this is only what shows until it plays, or where a browser will not play it. */
vec2 ripples(vec2 at) {
  vec3 dir = look(at);
  float t = uEye / max(-dir.z, .012);
  vec2 p = vec2(dir.x * t - middle(dir.y * t), dir.y * t), s = vec2(0.);
  float bent = noise(p / 23.) * 26. + noise(p / 7. + .4) * 9.;
  for (int i = 0; i < 6; i++) {
    float n = float(i), size = 1.5 * pow(.72, n), turn = sin(n * 2.4) * .8;
    vec2 k = vec2(sin(turn), cos(turn)) * 6.2832 / size;
    float fast = fract(uTime * (.4 + .25 * sqrt(size)) / size) * 6.2832;
    s += normalize(k) * cos(dot(k, p) + fast + bent * (1. + n * .3)) * exp(-t * .012 / size);
  }
  return s / 2.4;
}
vec2 stir(vec2 at, float far) {
  float m = mask(at), w = wet(at);
  if (w > 0.) {
    vec2 s = ripples(at) * w * vec2(.0016, .0022) / (1. + far * .05) * rest();
    return at + s * wet(at + s);
  }
  float leaf = smoothstep(.08, .36, m);
  float gust = noise(vec2(uTime * .012, uTime * .005) + at * .2) - .5;
  float reach = leaf / (1. + far * .035);
  return at + reach * vec2(gust * .010 + sin(uTime * 1.2 + at.x * 50. + at.y * 31.) * .0005,
                           sin(uTime * .9 + at.x * 63.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float w = wet(at);
  if (w > 0.) {
    float s = ripples(at).y;
    light *= 1. + w * s * .07 * rest() / (1. + far * .012);
  }
  // clear air by day; at dusk it is thicker, and gathers over the water
  vec2 ground = dir.xy * far;
  float drift = noise(ground / 90. + vec2(uTime * .0016, uTime * .0009)) * .7
    + noise(ground / 37. - vec2(uTime * .0023, 0.)) * .5 - .6;
  float d = min(far, 400.);
  float air = d * mix(.0014, .0006, uLight);
  float low = under(uEye, uEye + dir.z * far, 1.2, 1.1);
  float mist = low * min(d, 160.) * mix(.0050, .0004, uLight) * clamp(.7 + 3. * drift, .15, 2.);
  float through = exp(-(air + mist) * smoothstep(12., 90., far));
  vec3 veil = mix(vec3(.105, .125, .185), vec3(.80, .84, .84), uLight);
  return mix(veil, light, far > 5000. ? 1. : through);
}
`;

export const load = loadPlate("river", { shader, drift: [0.16, 0.16, 0.07] });
