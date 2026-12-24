/* The stone pillars (scripts/dev/stone-pillars-scene.py): mist fills the valley and is drawn between the columns, sheet
 * behind sheet, rising a little and sinking again; the pines on the ledges stir. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  float leaf = smoothstep(.08, .36, mask(at));
  float gust = noise(vec2(uTime * .012, uTime * .005) + at * .2) - .5;
  return at + leaf / (1. + far * .006) * vec2(gust * .0070 + sin(uTime * 1.1 + at.x * 50. + at.y * 27.) * .0005,
                                              sin(uTime * .9 + at.x * 63.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float toward = pow(clamp(.62 - dir.x * .75, 0., 1.), 2.); // the sun stands to the left
  vec3 white = mix(mix(vec3(.030, .040, .066), vec3(.058, .068, .092), toward), mix(vec3(.50, .58, .66), vec3(.95, .82, .62), toward), uLight);
  bool sky = far > 50000.;
  // from the farthest sheet to the nearest: each lies in front of what stands behind it
  for (int i = 8; i >= 0; i--) {
    float n = float(i), d = 105. * pow(1.52, n);
    float behind = sky ? 1. : smoothstep(d, d * 1.22, far);
    if (behind <= 0.) continue;
    vec3 p = dir * d;
    vec2 q = vec2(p.x + 40. * n, p.z * 1.7) / (190. + 46. * n);
    float body = noise(q + vec2(uTime * .0021 / (1. + n * .25), -uTime * .0006)) * .60
      + noise(q * 2.6 + vec2(uTime * .0052 / (1. + n * .25), uTime * .0011) + .37 * n) * .28
      + noise(q * 6.1 + vec2(uTime * .0100, .2 * n)) * .12;
    // deep in the valley it is full; higher up only what the wind lifts out of it
    float top = -34. + 7. * n + 9. * sin(uTime * .021 + n * 1.9);
    float full = smoothstep(top + 62., top - 46., p.z - (body - .5) * 120.);
    float thick = full * mix(.30, .92, smoothstep(.34, .66, body)) * (.50 + .05 * n);
    light = mix(light, white * (.86 + .28 * body), clamp(thick * behind, 0., .96));
  }
  return light;
}
`;

export const load = loadPlate("stone-pillars", { shader, drift: [0.35, 0.35, 0.15] });
