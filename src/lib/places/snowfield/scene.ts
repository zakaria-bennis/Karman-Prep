/* On the ice of Queen Maud Land in Antarctica, the wind drawing snow off its carved surface toward the towers of
 * the Fenris range (scripts/dev/snowfield-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { BLOWN_SNOW, GLITTER, SKYLINE } from "@/lib/places/winter";

const shader =
  BLOWN_SNOW +
  GLITTER +
  SKYLINE +
  /* glsl */ `
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  far = solid(at, far);
  float snow = dot(light, vec3(.33));
  light *= 1. + 3. * glitter(at, far, mix(snow * 6., snow, uLight));
  // the driest air there is: a hundred kilometres are clear
  light = airlight(light, dir, far, 110000., mix(vec3(.014, .017, .022), vec3(.50, .60, .74), uLight));
  // what the wind carries takes the light of the snow it comes from
  float veil = blown(dir, vec2(3.1, 1.1)) * smoothstep(1200., 400., far) * smoothstep(6., 30., far);
  return mix(light, mix(vec3(.11, .12, .135), vec3(.66, .69, .75), uLight), veil * .3);
}
`;

export const load = loadPlate("snowfield", { shader, drift: [0.07, 0.06, 0.02] });
