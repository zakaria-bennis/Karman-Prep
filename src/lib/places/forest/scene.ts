/* Firs and pines on real mountains in Washington State, with morning or moonlit mist (scripts/dev/forest-scene.py). */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  float near = smoothstep(170., 40., far) * smoothstep(1., .55, at.y);
  float gust = noise(vec2(uTime * .013, uTime * .004) + at * .1) - .5;
  // the clouds go by far overhead, slower toward the horizon and still behind the ridges, so nothing tears
  float high = smoothstep(.30, .02, at.y) * smoothstep(0., .12, at.x) * smoothstep(1., .88, at.x);
  at.x += high * (sin(uTime * .0047) * .030 + sin(uTime * .0113 + 1.) * .008);
  return at + near * vec2(gust * .0042 + sin(uTime * 1.3 + at.x * 46.) * .00035,
                          sin(uTime * 1.1 + at.x * 60.) * .00025);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the mask is how much of each dot a near tree covers; the distance is of what lies behind it, and so does the mist
  float tree = mask(at);
  float through = 1., mist = 0., a = 70.;
  for (int i = 0; i < 30; i++) {
    float b = min(a * 1.19, far);
    if (b <= a) break;
    float mid = (a + b) * .5;
    vec2 ground = dir.xy * mid / 7168.;
    // it billows: its fine shapes turn over in height as they do along the ground, and it is torn at its edges
    vec2 roll = vec2(dir.x * mid / 620. + mid / 2300., (uEye + dir.z * mid) / 210.);
    float torn = (noise(roll * .35 + vec2(uTime * .0019, uTime * .0006)) - .5) * 1.6
               + (noise(roll + vec2(uTime * .0036, -uTime * .0009)) - .5) * 1.1
               + (noise(roll * 2.9 - vec2(uTime * .0051, uTime * .0012)) - .5) * .6;
    float v = (noise(ground + vec2(uTime * .0011, 0.)) - .5) * 3.4
            + (noise(ground * 3.7 - vec2(uTime * .0021, uTime * .0007)) - .5) * 2.
            + torn;
    float low = under(uEye + dir.z * a, uEye + dir.z * b, -165. + 44. * v, 20.);
    float air = .000055 * exp(-max(uEye + dir.z * mid + 300., 0.) / 900.);
    float hidden = 1. - exp(-(clamp(.5 + .5 * v, .1, 1.5) * .0021 * low + air) * (b - a));
    mist += through * hidden;
    through *= 1. - hidden;
    a = a * 1.19;
  }
  through = mix(through, 1., tree);
  mist *= 1. - tree;
  float sun = exp(-pow(dir.x / dir.y / uHalf + 1.1, 2.) / .9);
  vec3 day = mix(vec3(.40, .48, .60), vec3(1.23, .99, .72), sun);
  vec3 night = mix(vec3(.022, .038, .066), vec3(.070, .092, .122), sun * .8);
  // morning air among the near trees: it lifts their shadows, so that words can be read over them
  if (far < 50000. || tree > .5) light = mix(light, light * 1.15 + vec3(.0190, .0212, .0218), uLight);
  return light * through + mix(night, day, uLight) * mist;
}
`;

export const load = loadPlate("forest", { shader, drift: [0.4, 0.45, 0.2] });
