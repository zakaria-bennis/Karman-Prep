/* High over Yosemite Valley after snow, with cloud drifting along its walls (scripts/dev/winter-valley-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { SKYLINE, SLOW_SKY } from "@/lib/places/winter";

const shader =
  SLOW_SKY +
  SKYLINE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  float near = smoothstep(190., 40., far) * smoothstep(1., .6, at.y);
  float gust = noise(vec2(uTime * .009, uTime * .003) + at * .1) - .5;
  return at + cloudward(at, .006) + near * vec2(gust * .0024 + sin(uTime * 1.1 + at.x * 46.) * .0002, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  far = solid(at, far);
  // the night's cold lies on the valley floor as one thin sheet of fog, open in places (the clear air above it is in
  // the picture)
  float through = 1., a = 900.;
  for (int i = 0; i < 16; i++) {
    float b = min(a * 1.18, far);
    if (b <= a) break;
    vec2 ground = dir.xy * (a + b) * .5 / 9000.;
    float v = noise(ground + vec2(uTime * .0009, uTime * .0003)) - .5 + (noise(ground * 3.7 - vec2(uTime * .0019, uTime * .0006)) - .5) * .6;
    through *= exp(-clamp(3.4 * v, 0., 1.5) * .0016 * under(uEye + dir.z * a, uEye + dir.z * b, -285. + 34. * v, 10.) * (b - a));
    a *= 1.18;
  }
  return mix(mix(vec3(.050, .068, .092), vec3(.66, .71, .80), uLight), light, through);
}
`;

export const load = loadPlate("winter-valley", { shader, drift: [0.9, 0.8, 0.4] });
