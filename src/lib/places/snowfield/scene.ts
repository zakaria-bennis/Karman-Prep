/* On the ice of Queen Maud Land in Antarctica, the wind drawing snow off its carved surface toward the towers of
 * the Fenris range (scripts/dev/snowfield-scene.py). */
import { eveningOf } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";
import { BLOWN_SNOW, GLITTER, PLUME, SKYLINE } from "@/lib/places/winter";

const shader =
  BLOWN_SNOW +
  GLITTER +
  SKYLINE +
  PLUME +
  /* glsl */ `
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the same wind smokes on the crests of the far towers
  float crest = plume(at, vec2(.050, -.010));
  vec3 smoke = mix(vec3(.10, .115, .14), vec3(.80, .80, .84), uLight);
  if (far > 50000.) return mix(light, smoke, crest * .8);
  far = solid(at, far);
  float snow = dot(light, vec3(.33));
  light *= 1. + 3. * glitter(at, far, mix(snow * 6., snow, uLight));
  // the driest air there is: eighty kilometres are clear
  light = airlight(light, dir, far, 80000., mix(vec3(.018, .032, .048), vec3(.50, .60, .74), uLight));
  // what the wind carries takes the light of the snow it comes from
  float veil = blown(dir, vec2(3.1, 1.1)) * smoothstep(1200., 400., far) * smoothstep(6., 30., far);
  return mix(light, mix(vec3(.11, .12, .135), vec3(.74, .74, .78), uLight), veil * .46) * (1. - crest * .5) + smoke * crest * .5;
}
`;

const EVENING = eveningOf({
  band: [0.2, 0.165, 0.085],
  above: [0.026, 0.058, 0.088],
  at: 0.04,
  thick: 0.075,
  high: 0.6,
  side: 0.2,
  land: [0.57, 0.65, 0.74],
  own: 0.35,
  snow: [0.012, 0.018, 0.026],
});

export const load = loadPlate("snowfield", { shader: shader + EVENING, drift: [0.07, 0.06, 0.02] });
