/* Standing on the clear ice of Saint Mary Lake while the wind draws snow over it (scripts/dev/frozen-lake-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { BLOWN_SNOW, GLITTER, SKYLINE, SLOW_SKY } from "@/lib/places/winter";

const shader =
  BLOWN_SNOW +
  GLITTER +
  SLOW_SKY +
  SKYLINE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + cloudward(at, .007 * uLight);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  far = solid(at, far);
  float snow = dot(light, vec3(.33));
  light *= 1. + 3.2 * glitter(at, far, mix(snow * 9., snow, uLight));
  // winter air: a little blue by distance, and cloud that hangs in the valley's end
  float sky = step(50000., far);
  float air = 1. - exp(-far * .000016 * (1. - sky));
  light = mix(light, mix(vec3(.026, .040, .062), vec3(.50, .60, .74), uLight), air);
  float height = uEye + dir.z * 5200.;
  float roll = noise(vec2(at.x * .5 - uTime * .0009, .3 + height * .00022)) * .6
             + noise(vec2(at.x * 1.5 - uTime * .0019, .6 + height * .0007 - uTime * .0008)) * .4;
  float cloud = smoothstep(2600., 6500., far) * (1. - sky) * smoothstep(.40, .78, roll) * exp(-pow((height - 260.) / 210., 2.));
  light = mix(light, mix(vec3(.040, .060, .088), vec3(.80, .83, .88), uLight), cloud * .62);
  float veil = blown(dir, vec2(2.3, -.75)) * smoothstep(1100., 500., far);
  return mix(light, mix(vec3(.072, .104, .150), vec3(.93, .93, .96), uLight), veil * .34);
}
`;

export const load = loadPlate("frozen-lake", { shader, drift: [0.12, 0.1, 0.03] });
