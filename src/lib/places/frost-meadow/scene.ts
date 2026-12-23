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
  // clear, cold air, warm toward the sun
  float sun = exp(-pow(dir.x / dir.y / uHalf - 1.35, 2.) / .9);
  light = airlight(light, dir, far, 42000., mix(vec3(.022, .038, .056), mix(vec3(.40, .45, .55), vec3(.72, .56, .42), sun), uLight));
  // and over the moor, from a stone's throw on, one thin sheet of ground mist no higher than a man
  float through = 1., a = 24.;
  for (int i = 0; i < 14; i++) {
    float b = min(a * 1.5, far);
    if (b <= a) break;
    vec2 ground = dir.xy * (a + b) * .5 / 700.;
    float v = noise(ground + vec2(uTime * .0011, uTime * .0004)) - .5 + (noise(ground * 4.3 - vec2(uTime * .0026, uTime * .0008)) - .5) * .5;
    through *= exp(-clamp(.35 + 2.2 * v, 0., 1.4) * .0042 * under(uEye + dir.z * a, uEye + dir.z * b, 1.4 + 1.5 * v, .7) * (b - a));
    a *= 1.5;
  }
  vec3 mist = mix(vec3(.060, .078, .100), mix(vec3(.50, .52, .60), vec3(.92, .72, .54), sun), uLight);
  return mix(mist, light, through);
}
`;

export const load = loadPlate("frost-meadow", { shader, drift: [0.035, 0.03, 0.012] });
