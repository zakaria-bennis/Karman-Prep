/* Firs and pines on real mountains in Washington State, with morning or moonlit mist (scripts/dev/forest-scene.py). */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  float near = smoothstep(170., 40., far) * smoothstep(1., .55, at.y);
  float gust = noise(vec2(uTime * .013, uTime * .004) + at * .1) - .5;
  return at + near * vec2(gust * .0042 + sin(uTime * 1.3 + at.x * 46.) * .00035,
                          sin(uTime * 1.1 + at.x * 60.) * .00025);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float through = 1., mist = 0., a = 70.;
  for (int i = 0; i < 30; i++) {
    float b = min(a * 1.19, far);
    if (b <= a) break;
    float mid = (a + b) * .5;
    vec2 ground = dir.xy * mid / 7168.;
    float v = (noise(ground + vec2(uTime * .0011, 0.)) - .5) * 3.4
            + (noise(ground * 3.7 - vec2(uTime * .0021, uTime * .0007)) - .5) * 2.;
    float low = under(uEye + dir.z * a, uEye + dir.z * b, -165. + 44. * v, 20.);
    float air = .000055 * exp(-max(uEye + dir.z * mid + 300., 0.) / 900.);
    float hidden = 1. - exp(-(clamp(.5 + .5 * v, .1, 1.5) * .0021 * low + air) * (b - a));
    mist += through * hidden;
    through *= 1. - hidden;
    a = a * 1.19;
  }
  float sun = exp(-pow(dir.x / dir.y / uHalf + 1.1, 2.) / .9);
  vec3 day = mix(vec3(.40, .48, .60), vec3(1.23, .99, .72), sun);
  vec3 night = mix(vec3(.072, .099, .144), vec3(.135, .153, .18), sun * .35);
  return light * through + mix(night, day, uLight) * mist;
}
`;

export const load = loadPlate("forest", { shader, drift: [0.9, 0.9, 0.45] });
