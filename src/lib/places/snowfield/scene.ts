/* Low on the Juneau Icefield, the wind drawing snow off its carved surface past one lone peak
 * (scripts/dev/snowfield-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { BLOWN_SNOW, GLITTER, SKYLINE, SLOW_SKY } from "@/lib/places/winter";

const shader =
  BLOWN_SNOW +
  GLITTER +
  SLOW_SKY +
  SKYLINE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + cloudward(at, .004);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  far = solid(at, far);
  float snow = dot(light, vec3(.33));
  light *= 1. + 4. * glitter(at, far, mix(snow * 8., snow, uLight));
  float sky = step(50000., far);
  float sun = exp(-pow(dir.x / dir.y / uHalf + 1.5, 2.) / 1.4); // it stands left of the picture
  vec3 haze = mix(vec3(.050, .052, .085), mix(vec3(.46, .58, .80), vec3(1.05, .86, .66), sun), uLight);
  light = mix(light, haze, (1. - exp(-far * .000022)) * (1. - sky));
  // the plain smokes: snow in the air above it, thicker in gusts, thin overhead
  float height = max(uEye + dir.z * min(far, 9000.), 0.);
  float roll = noise(vec2(at.x * .45 - uTime * .0016, height * .0011 + uTime * .0004)) * .6
             + noise(vec2(at.x * 1.7 - uTime * .0042, height * .0042 - uTime * .0009)) * .4;
  float smoke = smoothstep(500., 4200., far) * (1. - sky) * smoothstep(.34, .74, roll) * exp(-height / 95.);
  // and always a little of it at the foot of the peaks
  smoke = max(smoke * .75, .5 * smoothstep(900., 3000., far) * (1. - sky) * exp(-height / 34.) * (.6 + .8 * roll));
  light = mix(light, haze * 1.12, min(smoke, .85));
  float veil = blown(dir, vec2(3.1, 1.1)) * smoothstep(1400., 500., far) * smoothstep(5., 26., far);
  return mix(light, mix(vec3(.085, .090, .145), mix(vec3(.64, .75, .94), vec3(1.08, .96, .84), sun), uLight), veil * 0.26);
}
`;

export const load = loadPlate("snowfield", { shader, drift: [0.07, 0.06, 0.02] });
