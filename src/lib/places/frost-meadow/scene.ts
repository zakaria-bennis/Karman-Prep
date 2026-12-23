/* Low in the white grass of the Murnau moor at sunrise, mist between the trees (scripts/dev/frost-meadow-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { GLITTER, SKYLINE, SLOW_SKY } from "@/lib/places/winter";

const shader =
  GLITTER +
  SLOW_SKY +
  SKYLINE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the nearest blades nod; what stands farther is stiff with frost
  float near = smoothstep(9., 1.5, far) * smoothstep(.45, .8, at.y);
  float gust = noise(vec2(uTime * .011 + at.x * .22, uTime * .004)) - .5;
  float nod = gust * .0060 + sin(uTime * 1.2 + at.x * 38. + at.y * 9.) * .0005;
  return at + cloudward(at, .004) + near * smoothstep(1., .8, at.y) * vec2(nod, abs(nod) * .15);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  far = solid(at, far);
  light *= 1. + 5. * glitter(at, far, dot(light, vec3(.33)) * mix(9., 1.2, uLight));
  float sun = exp(-pow(dir.x / dir.y / uHalf + 1.35, 2.) / .75);
  // the mist lies on the moor a few metres deep, thicker with distance, and rolls slowly
  float through = 1., mist = 0., a = 9.;
  for (int i = 0; i < 24; i++) {
    float b = min(a * 1.36, far);
    if (b <= a) break;
    float mid = (a + b) * .5;
    vec2 ground = dir.xy * mid / 900.;
    float v = (noise(ground + vec2(uTime * .0011, uTime * .0004)) - .5) * 3.4
            + (noise(ground * 4.3 - vec2(uTime * .0026, uTime * .0008)) - .5) * 2.;
    float low = under(uEye + dir.z * a, uEye + dir.z * b, 5.5 + 4.5 * v, 2.6);
    float haze = .00007 * exp(-max(uEye + dir.z * mid, 0.) / 420.);
    float hidden = 1. - exp(-(clamp(.55 + .5 * v, .06, 1.6) * .0052 * low + haze) * (b - a));
    mist += through * hidden;
    through *= 1. - hidden;
    a *= 1.36;
  }
  vec3 day = mix(vec3(.66, .66, .76), vec3(1.55, 1.08, .68), sun);
  vec3 night = mix(vec3(.052, .080, .132), vec3(.105, .145, .215), sun);
  return light * through + mix(night, day, uLight) * mist;
}
`;

export const load = loadPlate("frost-meadow", { shader, drift: [0.035, 0.03, 0.012] });
